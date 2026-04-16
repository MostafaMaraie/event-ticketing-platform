import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource, In } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

import { Reservation } from './entities/reservation.entity';
import { ReservationSeat } from './entities/reservation-seat.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { Event } from '../events/entities/event.entity';
import { CreateReservationDto } from './dto/create-reservation.dto';
import { QueryReservationsDto } from './dto/query-reservations.dto';
import {
    ReservationStatus,
    EventSeatStatus,
    EventStatus,
} from '../../common/enums';
import { PaginatedResult, paginate } from '../../common/interfaces/paginated-result.interface';

const LOCK_TTL_SECONDS = 600; // 10-minute seat hold
const RESERVATION_EXPIRY_MINUTES = 10;

@Injectable()
export class ReservationsService {
    private readonly logger = new Logger(ReservationsService.name);
    private readonly redis: Redis;

    constructor(
        @InjectRepository(Reservation)
        private readonly reservationRepo: Repository<Reservation>,
        @InjectRepository(ReservationSeat)
        private readonly reservationSeatRepo: Repository<ReservationSeat>,
        @InjectRepository(EventSeat)
        private readonly eventSeatRepo: Repository<EventSeat>,
        @InjectRepository(Event)
        private readonly eventRepo: Repository<Event>,
        private readonly dataSource: DataSource,
        private readonly config: ConfigService,
    ) {
        this.redis = new Redis({
            host: this.config.get('redis.host'),
            port: this.config.get('redis.port'),
            password: this.config.get('redis.password'),
        });
    }

    /**
     * Create a reservation with the 2-layer concurrency strategy:
     * 1. Redis distributed locks — fast, optimistic seat hold
     * 2. PostgreSQL SELECT ... FOR UPDATE — transactional correctness guarantee
     *
     * Flow:
     *  - Acquire Redis locks on all requested seat IDs (NX + TTL)
     *  - Open DB transaction
     *  - SELECT event_seats FOR UPDATE WHERE id IN (...) AND status = AVAILABLE
     *  - Validate all seats are available; if not, release Redis locks and abort
     *  - Insert Reservation + ReservationSeats, update EventSeat status to LOCKED
     *  - Commit
     *  - Redis locks auto-expire after TTL (acts as a safety net)
     */
    async create(userId: string, dto: CreateReservationDto): Promise<Reservation> {
        // Validate event exists and is bookable
        const event = await this.eventRepo.findOne({ where: { id: dto.eventId } });
        if (!event) {
            throw new NotFoundException('Event not found');
        }
        if (event.status !== EventStatus.PUBLISHED) {
            throw new BadRequestException('Event is not open for reservations');
        }

        // Deduplicate seat IDs
        const seatIds = [...new Set(dto.eventSeatIds)];

        // Layer 1: Acquire Redis distributed locks
        const lockKeys = seatIds.map((id) => `seat-lock:${id}`);
        const acquiredLocks: string[] = [];

        try {
            for (const key of lockKeys) {
                const result = await this.redis.set(key, userId, 'EX', LOCK_TTL_SECONDS, 'NX');
                if (!result) {
                    // Could not lock this seat — someone else holds it
                    throw new ConflictException(
                        'One or more selected seats are currently being reserved by another user. Please try again.',
                    );
                }
                acquiredLocks.push(key);
            }

            // Layer 2: DB transaction with row-level locking
            return await this.dataSource.transaction(async (manager) => {
                // Lock rows and fetch seats atomically
                const eventSeats = await manager
                    .getRepository(EventSeat)
                    .createQueryBuilder('es')
                    .setLock('pessimistic_write')
                    .where('es.id IN (:...seatIds)', { seatIds })
                    .andWhere('es.eventId = :eventId', { eventId: dto.eventId })
                    .getMany();

                // Validate all requested seats exist for this event
                if (eventSeats.length !== seatIds.length) {
                    throw new BadRequestException(
                        'One or more seat IDs are invalid for this event',
                    );
                }

                // Validate all seats are available
                const unavailable = eventSeats.filter(
                    (s) => s.status !== EventSeatStatus.AVAILABLE,
                );
                if (unavailable.length > 0) {
                    throw new ConflictException(
                        'One or more selected seats are no longer available',
                    );
                }

                // Calculate total
                const totalAmount = eventSeats.reduce(
                    (sum, s) => sum + Number(s.price),
                    0,
                );

                // Create reservation
                const reservation = manager.getRepository(Reservation).create({
                    userId,
                    eventId: dto.eventId,
                    status: ReservationStatus.PENDING,
                    totalAmount,
                    expiresAt: new Date(
                        Date.now() + RESERVATION_EXPIRY_MINUTES * 60 * 1000,
                    ),
                });
                const savedReservation = await manager
                    .getRepository(Reservation)
                    .save(reservation);

                // Create reservation seats (price snapshot)
                const reservationSeats = eventSeats.map((es) =>
                    manager.getRepository(ReservationSeat).create({
                        reservationId: savedReservation.id,
                        eventSeatId: es.id,
                        priceAtBooking: es.price,
                    }),
                );
                await manager.getRepository(ReservationSeat).save(reservationSeats);

                // Mark event seats as LOCKED
                await manager
                    .getRepository(EventSeat)
                    .createQueryBuilder()
                    .update()
                    .set({
                        status: EventSeatStatus.LOCKED,
                        reservationId: savedReservation.id,
                    })
                    .where('id IN (:...seatIds)', { seatIds })
                    .execute();

                this.logger.log(
                    `Reservation ${savedReservation.id} created: ${seatIds.length} seats locked for user ${userId}`,
                );

                return savedReservation;
            });
        } catch (error) {
            // Release Redis locks on any failure
            await this.releaseRedisLocks(acquiredLocks);
            throw error;
        }
    }

    async findMyReservations(
        userId: string,
        query: QueryReservationsDto,
    ): Promise<PaginatedResult<Reservation>> {
        const { page, limit, status } = query;
        const qb = this.reservationRepo
            .createQueryBuilder('reservation')
            .leftJoinAndSelect('reservation.reservationSeats', 'rs')
            .leftJoinAndSelect('rs.eventSeat', 'es')
            .leftJoinAndSelect('reservation.event', 'event')
            .where('reservation.userId = :userId', { userId });

        if (status) {
            qb.andWhere('reservation.status = :status', { status });
        }

        qb.orderBy('reservation.createdAt', 'DESC');
        qb.skip((page - 1) * limit).take(limit);

        const [data, total] = await qb.getManyAndCount();
        return paginate(data, total, page, limit);
    }

    async findOne(id: string, userId?: string): Promise<Reservation> {
        const qb = this.reservationRepo
            .createQueryBuilder('reservation')
            .leftJoinAndSelect('reservation.reservationSeats', 'rs')
            .leftJoinAndSelect('rs.eventSeat', 'es')
            .leftJoinAndSelect('reservation.event', 'event')
            .where('reservation.id = :id', { id });

        if (userId) {
            qb.andWhere('reservation.userId = :userId', { userId });
        }

        const reservation = await qb.getOne();
        if (!reservation) {
            throw new NotFoundException('Reservation not found');
        }
        return reservation;
    }

    async cancel(id: string, userId: string): Promise<Reservation> {
        const reservation = await this.findOne(id, userId);

        if (reservation.status !== ReservationStatus.PENDING) {
            throw new BadRequestException(
                `Cannot cancel a reservation with status ${reservation.status}`,
            );
        }

        return this.dataSource.transaction(async (manager) => {
            // Revert event seats to AVAILABLE
            const seatIds = reservation.reservationSeats.map((rs) => rs.eventSeatId);
            if (seatIds.length > 0) {
                await manager
                    .getRepository(EventSeat)
                    .createQueryBuilder()
                    .update()
                    .set({ status: EventSeatStatus.AVAILABLE, reservationId: null })
                    .where('id IN (:...seatIds)', { seatIds })
                    .execute();

                // Release Redis locks
                const lockKeys = seatIds.map((sid) => `seat-lock:${sid}`);
                await this.releaseRedisLocks(lockKeys);
            }

            reservation.status = ReservationStatus.CANCELLED;
            return manager.getRepository(Reservation).save(reservation);
        });
    }

    /**
     * Called by the Payments module after successful payment.
     * Transitions reservation to CONFIRMED and seats to SOLD.
     */
    async confirmReservation(reservationId: string): Promise<Reservation> {
        return this.dataSource.transaction(async (manager) => {
            const reservation = await manager.getRepository(Reservation).findOne({
                where: { id: reservationId },
                relations: ['reservationSeats'],
            });

            if (!reservation) {
                throw new NotFoundException('Reservation not found');
            }

            if (reservation.status !== ReservationStatus.PENDING) {
                throw new BadRequestException(
                    `Cannot confirm reservation with status ${reservation.status}`,
                );
            }

            // Mark seats as SOLD
            const seatIds = reservation.reservationSeats.map((rs) => rs.eventSeatId);
            if (seatIds.length > 0) {
                await manager
                    .getRepository(EventSeat)
                    .createQueryBuilder()
                    .update()
                    .set({ status: EventSeatStatus.SOLD })
                    .where('id IN (:...seatIds)', { seatIds })
                    .execute();

                // Release Redis locks (no longer needed once SOLD in DB)
                const lockKeys = seatIds.map((sid) => `seat-lock:${sid}`);
                await this.releaseRedisLocks(lockKeys);
            }

            reservation.status = ReservationStatus.CONFIRMED;
            return manager.getRepository(Reservation).save(reservation);
        });
    }

    /**
     * Expire overdue PENDING reservations.
     * Designed to be called from a BullMQ scheduled job or cron.
     */
    async expireOverdueReservations(): Promise<number> {
        const overdueReservations = await this.reservationRepo
            .createQueryBuilder('reservation')
            .leftJoinAndSelect('reservation.reservationSeats', 'rs')
            .where('reservation.status = :status', { status: ReservationStatus.PENDING })
            .andWhere('reservation.expiresAt < :now', { now: new Date() })
            .getMany();

        let expired = 0;

        for (const reservation of overdueReservations) {
            await this.dataSource.transaction(async (manager) => {
                const seatIds = reservation.reservationSeats.map((rs) => rs.eventSeatId);
                if (seatIds.length > 0) {
                    await manager
                        .getRepository(EventSeat)
                        .createQueryBuilder()
                        .update()
                        .set({ status: EventSeatStatus.AVAILABLE, reservationId: null })
                        .where('id IN (:...seatIds)', { seatIds })
                        .execute();

                    const lockKeys = seatIds.map((sid) => `seat-lock:${sid}`);
                    await this.releaseRedisLocks(lockKeys);
                }

                reservation.status = ReservationStatus.EXPIRED;
                await manager.getRepository(Reservation).save(reservation);
            });
            expired++;
        }

        if (expired > 0) {
            this.logger.log(`Expired ${expired} overdue reservations`);
        }
        return expired;
    }

    // ─── Private helpers ──────────────────────────────────────────────

    private async releaseRedisLocks(keys: string[]): Promise<void> {
        if (keys.length === 0) return;
        try {
            await this.redis.del(...keys);
        } catch (err) {
            this.logger.warn(`Failed to release Redis locks: ${err}`);
        }
    }
}

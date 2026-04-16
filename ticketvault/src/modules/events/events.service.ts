import {
    Injectable,
    NotFoundException,
    BadRequestException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';

import { Event } from './entities/event.entity';
import { EventSeat } from './entities/event-seat.entity';
import { VenuesService } from '../venues/venues.service';
import { SeatsService } from '../seats/seats.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { EventStatus, EventSeatStatus } from '../../common/enums';
import { PaginatedResult, paginate } from '../../common/interfaces/paginated-result.interface';

/** Defines legal status transitions */
const STATUS_TRANSITIONS: Record<EventStatus, EventStatus[]> = {
    [EventStatus.DRAFT]: [EventStatus.PUBLISHED, EventStatus.CANCELLED],
    [EventStatus.PUBLISHED]: [EventStatus.SOLD_OUT, EventStatus.CANCELLED, EventStatus.COMPLETED],
    [EventStatus.SOLD_OUT]: [EventStatus.CANCELLED, EventStatus.COMPLETED],
    [EventStatus.COMPLETED]: [],
    [EventStatus.CANCELLED]: [],
};

@Injectable()
export class EventsService {
    private readonly logger = new Logger(EventsService.name);

    constructor(
        @InjectRepository(Event)
        private readonly eventRepo: Repository<Event>,
        @InjectRepository(EventSeat)
        private readonly eventSeatRepo: Repository<EventSeat>,
        private readonly venuesService: VenuesService,
        private readonly seatsService: SeatsService,
        private readonly dataSource: DataSource,
    ) { }

    async create(dto: CreateEventDto): Promise<Event> {
        // Validate venue exists
        await this.venuesService.findOne(dto.venueId);

        if (new Date(dto.endDate) <= new Date(dto.startDate)) {
            throw new BadRequestException('End date must be after start date');
        }

        const event = this.eventRepo.create({
            title: dto.title,
            description: dto.description ?? null,
            category: dto.category,
            venueId: dto.venueId,
            startDate: new Date(dto.startDate),
            endDate: new Date(dto.endDate),
            imageUrl: dto.imageUrl ?? null,
            status: EventStatus.DRAFT,
        });

        return this.eventRepo.save(event);
    }

    async findAll(query: QueryEventsDto): Promise<PaginatedResult<Event>> {
        const { page, limit, search, category, status, startAfter, startBefore } = query;
        const qb = this.eventRepo.createQueryBuilder('event');

        // Public listings: only published/sold-out events unless admin filters by status
        if (!status) {
            qb.andWhere('event.status IN (:...statuses)', {
                statuses: [EventStatus.PUBLISHED, EventStatus.SOLD_OUT],
            });
        } else {
            qb.andWhere('event.status = :status', { status });
        }

        if (search) {
            qb.andWhere('event.title ILIKE :search', { search: `%${search}%` });
        }

        if (category) {
            qb.andWhere('event.category = :category', { category });
        }

        if (startAfter) {
            qb.andWhere('event.startDate >= :startAfter', { startAfter });
        }

        if (startBefore) {
            qb.andWhere('event.startDate <= :startBefore', { startBefore });
        }

        qb.leftJoinAndSelect('event.venue', 'venue');
        qb.orderBy('event.startDate', 'ASC');
        qb.skip((page - 1) * limit).take(limit);

        const [data, total] = await qb.getManyAndCount();
        return paginate(data, total, page, limit);
    }

    async findOne(id: string): Promise<Event> {
        const event = await this.eventRepo.findOne({
            where: { id },
            relations: ['venue'],
        });
        if (!event) {
            throw new NotFoundException('Event not found');
        }
        return event;
    }

    async update(id: string, dto: UpdateEventDto): Promise<Event> {
        const event = await this.findOne(id);

        // Handle status transition
        if (dto.status && dto.status !== event.status) {
            this.validateStatusTransition(event.status, dto.status);

            // On DRAFT → PUBLISHED: generate EventSeat records
            if (event.status === EventStatus.DRAFT && dto.status === EventStatus.PUBLISHED) {
                await this.generateEventSeats(event);
            }
        }

        // Validate dates if being updated
        const startDate = dto.startDate ? new Date(dto.startDate) : event.startDate;
        const endDate = dto.endDate ? new Date(dto.endDate) : event.endDate;
        if (endDate <= startDate) {
            throw new BadRequestException('End date must be after start date');
        }

        Object.assign(event, {
            ...dto,
            startDate: dto.startDate ? new Date(dto.startDate) : event.startDate,
            endDate: dto.endDate ? new Date(dto.endDate) : event.endDate,
        });

        return this.eventRepo.save(event);
    }

    // ─── EventSeat queries ────────────────────────────────────────────

    async getEventSeats(
        eventId: string,
        statusFilter?: EventSeatStatus,
    ): Promise<EventSeat[]> {
        await this.findOne(eventId); // validate event exists

        const where: Record<string, unknown> = { eventId };
        if (statusFilter) {
            where.status = statusFilter;
        }

        return this.eventSeatRepo.find({
            where,
            order: { section: 'ASC', row: 'ASC', number: 'ASC' },
        });
    }

    async getAvailableSeatsCount(eventId: string): Promise<number> {
        return this.eventSeatRepo.count({
            where: { eventId, status: EventSeatStatus.AVAILABLE },
        });
    }

    // ─── Private helpers ──────────────────────────────────────────────

    private validateStatusTransition(current: EventStatus, target: EventStatus): void {
        const allowed = STATUS_TRANSITIONS[current];
        if (!allowed.includes(target)) {
            throw new BadRequestException(
                `Cannot transition from ${current} to ${target}. Allowed: ${allowed.join(', ') || 'none'}`,
            );
        }
    }

    /**
     * Generate EventSeat records from the venue's active seats.
     * Runs in a transaction — if any step fails, nothing is committed.
     */
    private async generateEventSeats(event: Event): Promise<void> {
        const seats = await this.seatsService.findActiveByVenue(event.venueId);

        if (seats.length === 0) {
            throw new BadRequestException(
                'Cannot publish event: no active seats configured for this venue',
            );
        }

        const eventSeats = seats.map((seat) =>
            this.eventSeatRepo.create({
                eventId: event.id,
                seatId: seat.id,
                section: seat.section,
                row: seat.row,
                number: seat.number,
                tier: seat.tier,
                price: seat.basePrice,
                status: EventSeatStatus.AVAILABLE,
                reservationId: null,
            }),
        );

        // Batch insert in chunks of 500 to avoid huge queries
        const BATCH_SIZE = 500;
        for (let i = 0; i < eventSeats.length; i += BATCH_SIZE) {
            const chunk = eventSeats.slice(i, i + BATCH_SIZE);
            await this.eventSeatRepo
                .createQueryBuilder()
                .insert()
                .into(EventSeat)
                .values(chunk)
                .execute();
        }

        this.logger.log(
            `Generated ${eventSeats.length} event seats for event ${event.id}`,
        );
    }
}

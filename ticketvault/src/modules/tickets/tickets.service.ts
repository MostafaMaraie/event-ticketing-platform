import {
    Injectable,
    NotFoundException,
    BadRequestException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';
import * as crypto from 'crypto';

import { Ticket } from './entities/ticket.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Payment } from '../payments/entities/payment.entity';
import { ValidateTicketDto } from './dto/validate-ticket.dto';
import { TicketStatus } from '../../common/enums';

@Injectable()
export class TicketsService {
    private readonly logger = new Logger(TicketsService.name);

    constructor(
        @InjectRepository(Ticket)
        private readonly ticketRepo: Repository<Ticket>,
        @InjectRepository(Reservation)
        private readonly reservationRepo: Repository<Reservation>,
        @InjectRepository(Payment)
        private readonly paymentRepo: Repository<Payment>,
    ) { }

    /**
     * Listens for payment.completed events and auto-generates tickets.
     * One ticket per EventSeat in the confirmed reservation.
     */
    @OnEvent('payment.completed')
    async handlePaymentCompleted(payload: {
        paymentId: string;
        reservationId: string;
        userId: string;
    }) {
        const { paymentId, reservationId, userId } = payload;

        // Check if tickets already exist for this reservation (idempotent)
        const existingCount = await this.ticketRepo.count({
            where: { reservationId },
        });
        if (existingCount > 0) {
            this.logger.warn(`Tickets already exist for reservation ${reservationId}, skipping`);
            return;
        }

        const reservation = await this.reservationRepo.findOne({
            where: { id: reservationId },
            relations: ['reservationSeats', 'reservationSeats.eventSeat'],
        });

        if (!reservation) {
            this.logger.error(`Reservation ${reservationId} not found during ticket generation`);
            return;
        }

        const tickets: Ticket[] = [];

        for (const rs of reservation.reservationSeats) {
            const ticketNumber = this.generateTicketNumber();
            const qrPayload = this.generateQrPayload(ticketNumber);

            const ticket = this.ticketRepo.create({
                ticketNumber,
                userId,
                eventId: reservation.eventId,
                eventSeatId: rs.eventSeatId,
                reservationId,
                paymentId,
                status: TicketStatus.ACTIVE,
                qrPayload,
            });
            tickets.push(ticket);
        }

        await this.ticketRepo.save(tickets);
        this.logger.log(
            `Generated ${tickets.length} tickets for reservation ${reservationId}`,
        );
    }

    async findByUser(userId: string): Promise<Ticket[]> {
        return this.ticketRepo.find({
            where: { userId },
            relations: ['event', 'event.venue', 'eventSeat'],
            order: { createdAt: 'DESC' },
        });
    }

    async findOne(id: string, userId?: string): Promise<Ticket> {
        const where: Record<string, unknown> = { id };
        if (userId) where.userId = userId;

        const ticket = await this.ticketRepo.findOne({
            where,
            relations: ['event', 'eventSeat'],
        });
        if (!ticket) {
            throw new NotFoundException('Ticket not found');
        }
        return ticket;
    }

    async findByEvent(eventId: string): Promise<Ticket[]> {
        return this.ticketRepo.find({
            where: { eventId },
            relations: ['eventSeat'],
            order: { createdAt: 'ASC' },
        });
    }

    /**
     * Validate a ticket at the gate via QR payload or ticket number.
     * - Looks up by QR payload first, then by ticket number
     * - Verifies ticket is ACTIVE
     * - Marks ticket as USED (single-scan)
     */
    async validate(dto: ValidateTicketDto): Promise<{ valid: boolean; ticket?: Ticket; reason?: string }> {
        let ticket = await this.ticketRepo.findOne({
            where: { qrPayload: dto.payload },
            relations: ['event', 'eventSeat'],
        });

        if (!ticket) {
            // Fallback: try by ticket number
            ticket = await this.ticketRepo.findOne({
                where: { ticketNumber: dto.payload },
                relations: ['event', 'eventSeat'],
            });
        }

        if (!ticket) {
            return { valid: false, reason: 'Ticket not found' };
        }

        if (ticket.status === TicketStatus.USED) {
            return { valid: false, ticket, reason: 'Ticket has already been used' };
        }

        if (ticket.status !== TicketStatus.ACTIVE) {
            return { valid: false, ticket, reason: `Ticket status is ${ticket.status}` };
        }

        // Mark as used
        ticket.status = TicketStatus.USED;
        await this.ticketRepo.save(ticket);

        return { valid: true, ticket };
    }

    // ─── Private helpers ──────────────────────────────────────────────

    /** Generates a human-readable ticket number: TV-XXXXXXXX */
    private generateTicketNumber(): string {
        const hex = crypto.randomBytes(4).toString('hex').toUpperCase();
        return `TV-${hex}`;
    }

    /** Generates a QR payload containing ticket number + HMAC verification */
    private generateQrPayload(ticketNumber: string): string {
        const hmac = crypto
            .createHmac('sha256', process.env.JWT_ACCESS_SECRET || 'ticketvault-secret')
            .update(ticketNumber)
            .digest('hex')
            .substring(0, 16);
        return `${ticketNumber}:${hmac}`;
    }
}

import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Refund } from './entities/refund.entity';
import { Ticket } from '../tickets/entities/ticket.entity';
import { Payment } from '../payments/entities/payment.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { RequestRefundDto } from './dto/request-refund.dto';
import { ProcessRefundDto, RefundDecision } from './dto/process-refund.dto';
import { QueryRefundsDto } from './dto/query-refunds.dto';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
    RefundStatus,
    TicketStatus,
    PaymentStatus,
    EventSeatStatus,
    EventStatus,
} from '../../common/enums';

@Injectable()
export class RefundsService {
    private readonly logger = new Logger(RefundsService.name);

    constructor(
        @InjectRepository(Refund)
        private readonly refundRepo: Repository<Refund>,
        @InjectRepository(Ticket)
        private readonly ticketRepo: Repository<Ticket>,
        @InjectRepository(Payment)
        private readonly paymentRepo: Repository<Payment>,
        @InjectRepository(EventSeat)
        private readonly eventSeatRepo: Repository<EventSeat>,
        private readonly auditLog: AuditLogService,
        private readonly eventEmitter: EventEmitter2,
    ) { }

    // ─── User: Request a refund ────────────────────────────────────────

    async requestRefund(
        userId: string,
        dto: RequestRefundDto,
        ipAddress?: string,
    ): Promise<Refund> {
        const ticket = await this.ticketRepo.findOne({
            where: { id: dto.ticketId },
            relations: ['event', 'eventSeat'],
        });

        if (!ticket) {
            throw new NotFoundException('Ticket not found');
        }

        if (ticket.userId !== userId) {
            throw new BadRequestException('This ticket does not belong to you');
        }

        if (ticket.status !== TicketStatus.ACTIVE) {
            throw new BadRequestException(
                `Cannot refund a ticket with status ${ticket.status}`,
            );
        }

        // Cannot refund after event is completed
        if (ticket.event?.status === EventStatus.COMPLETED) {
            throw new BadRequestException(
                'Cannot request a refund for a completed event',
            );
        }

        // Check for existing refund on this ticket
        const existingRefund = await this.refundRepo.findOne({
            where: { ticketId: dto.ticketId },
        });
        if (existingRefund) {
            throw new ConflictException(
                `A refund already exists for this ticket (status: ${existingRefund.status})`,
            );
        }

        const refund = this.refundRepo.create({
            ticketId: dto.ticketId,
            userId,
            paymentId: ticket.paymentId,
            amount: ticket.eventSeat?.price ?? 0,
            status: RefundStatus.REQUESTED,
            reason: dto.reason ?? null,
        });

        const saved = await this.refundRepo.save(refund);

        this.auditLog.log({
            action: 'REFUND_REQUESTED',
            entityType: 'Refund',
            entityId: saved.id,
            userId,
            ipAddress,
            metadata: { ticketId: dto.ticketId, amount: saved.amount },
        });

        this.logger.log(
            `Refund ${saved.id} requested by user ${userId} for ticket ${dto.ticketId}`,
        );

        return saved;
    }

    // ─── User: My refunds ──────────────────────────────────────────────

    async findMyRefunds(
        userId: string,
        query: QueryRefundsDto,
    ): Promise<{ data: Refund[]; total: number }> {
        const where: Record<string, unknown> = { userId };
        if (query.status) where.status = query.status;

        const [data, total] = await this.refundRepo.findAndCount({
            where,
            relations: ['ticket'],
            order: { createdAt: 'DESC' },
            skip: (query.page - 1) * query.limit,
            take: query.limit,
        });

        return { data, total };
    }

    // ─── Admin: List all refunds ───────────────────────────────────────

    async findAll(
        query: QueryRefundsDto,
    ): Promise<{ data: Refund[]; total: number }> {
        const where: Record<string, unknown> = {};
        if (query.status) where.status = query.status;

        const [data, total] = await this.refundRepo.findAndCount({
            where,
            relations: ['ticket', 'user'],
            order: { createdAt: 'DESC' },
            skip: (query.page - 1) * query.limit,
            take: query.limit,
        });

        return { data, total };
    }

    // ─── Detail ────────────────────────────────────────────────────────

    async findOne(id: string, userId?: string): Promise<Refund> {
        const where: Record<string, unknown> = { id };
        if (userId) where.userId = userId;

        const refund = await this.refundRepo.findOne({
            where,
            relations: ['ticket', 'payment'],
        });
        if (!refund) {
            throw new NotFoundException('Refund not found');
        }
        return refund;
    }

    // ─── Admin: Process (approve / reject) ─────────────────────────────

    async processRefund(
        adminId: string,
        refundId: string,
        dto: ProcessRefundDto,
        ipAddress?: string,
    ): Promise<Refund> {
        const refund = await this.refundRepo.findOne({
            where: { id: refundId },
            relations: ['ticket', 'ticket.eventSeat'],
        });

        if (!refund) {
            throw new NotFoundException('Refund not found');
        }

        if (refund.status !== RefundStatus.REQUESTED) {
            throw new BadRequestException(
                `Cannot process a refund with status ${refund.status}`,
            );
        }

        if (dto.decision === RefundDecision.REJECT) {
            refund.status = RefundStatus.REJECTED;
            refund.processedBy = adminId;
            refund.adminNote = dto.adminNote ?? null;
            const saved = await this.refundRepo.save(refund);

            this.auditLog.log({
                action: 'REFUND_REJECTED',
                entityType: 'Refund',
                entityId: saved.id,
                userId: adminId,
                ipAddress,
                metadata: { reason: dto.adminNote },
            });

            return saved;
        }

        // ── Approve path ──
        refund.status = RefundStatus.APPROVED;
        refund.processedBy = adminId;
        refund.adminNote = dto.adminNote ?? null;
        await this.refundRepo.save(refund);

        // Mock gateway refund (in production, call Stripe refund API)
        const gatewaySuccess = await this.mockGatewayRefund(refund);

        if (!gatewaySuccess) {
            // Revert to REQUESTED so admin can retry
            refund.status = RefundStatus.REQUESTED;
            refund.processedBy = null;
            await this.refundRepo.save(refund);
            throw new BadRequestException(
                'Refund gateway processing failed. Please try again.',
            );
        }

        refund.status = RefundStatus.PROCESSED;
        await this.refundRepo.save(refund);

        // Mark ticket as REFUNDED
        await this.ticketRepo.update(refund.ticketId, {
            status: TicketStatus.REFUNDED,
        });

        // Release the event seat back to AVAILABLE
        if (refund.ticket?.eventSeatId) {
            await this.eventSeatRepo.update(refund.ticket.eventSeatId, {
                status: EventSeatStatus.AVAILABLE,
                reservationId: null,
            });
        }

        // Check if all tickets for this payment are refunded → mark payment REFUNDED
        await this.checkAndUpdatePaymentStatus(refund.paymentId);

        this.auditLog.log({
            action: 'REFUND_PROCESSED',
            entityType: 'Refund',
            entityId: refund.id,
            userId: adminId,
            ipAddress,
            metadata: { amount: refund.amount, ticketId: refund.ticketId },
        });

        // Emit event for downstream (e.g., waitlist notification)
        this.eventEmitter.emit('refund.processed', {
            refundId: refund.id,
            ticketId: refund.ticketId,
            eventSeatId: refund.ticket?.eventSeatId,
            eventId: refund.ticket?.eventId,
            userId: refund.userId,
        });

        this.logger.log(
            `Refund ${refund.id} processed (approved) by admin ${adminId}`,
        );

        return refund;
    }

    // ─── Private helpers ───────────────────────────────────────────────

    /**
     * If all tickets under a payment have been refunded, mark the payment as REFUNDED.
     */
    private async checkAndUpdatePaymentStatus(paymentId: string): Promise<void> {
        const tickets = await this.ticketRepo.find({ where: { paymentId } });
        const allRefunded = tickets.every(
            (t) => t.status === TicketStatus.REFUNDED,
        );

        if (allRefunded) {
            await this.paymentRepo.update(paymentId, {
                status: PaymentStatus.REFUNDED,
            });
        }
    }

    /**
     * Mock refund gateway — always succeeds in dev.
     * In production, replace with Stripe/PayPal refund API.
     */
    private async mockGatewayRefund(_refund: Refund): Promise<boolean> {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return true;
    }
}

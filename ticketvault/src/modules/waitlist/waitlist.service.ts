import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OnEvent } from '@nestjs/event-emitter';

import { WaitlistEntry } from './entities/waitlist-entry.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { JoinWaitlistDto } from './dto/join-waitlist.dto';
import { QueryWaitlistDto } from './dto/query-waitlist.dto';
import { AuditLogService } from '../audit-log/audit-log.service';
import { WaitlistStatus, EventSeatStatus } from '../../common/enums';

@Injectable()
export class WaitlistService {
    private readonly logger = new Logger(WaitlistService.name);

    /** How long (ms) a notified user has to act before the offer expires */
    private readonly OFFER_TTL_MS = 30 * 60 * 1000; // 30 minutes

    constructor(
        @InjectRepository(WaitlistEntry)
        private readonly waitlistRepo: Repository<WaitlistEntry>,
        @InjectRepository(EventSeat)
        private readonly eventSeatRepo: Repository<EventSeat>,
        private readonly auditLog: AuditLogService,
    ) { }

    // ─── User: Join waitlist ───────────────────────────────────────────

    async join(userId: string, dto: JoinWaitlistDto): Promise<WaitlistEntry> {
        // Check for existing active entry for same event + tier
        const existing = await this.waitlistRepo.findOne({
            where: {
                eventId: dto.eventId,
                userId,
                tier: dto.tier,
                status: WaitlistStatus.WAITING,
            },
        });
        if (existing) {
            throw new ConflictException(
                'You are already on the waitlist for this event and tier',
            );
        }

        const entry = this.waitlistRepo.create({
            eventId: dto.eventId,
            userId,
            tier: dto.tier,
            quantity: dto.quantity,
            status: WaitlistStatus.WAITING,
        });

        const saved = await this.waitlistRepo.save(entry);

        this.auditLog.log({
            action: 'WAITLIST_JOINED',
            entityType: 'WaitlistEntry',
            entityId: saved.id,
            userId,
            metadata: { eventId: dto.eventId, tier: dto.tier, quantity: dto.quantity },
        });

        this.logger.log(
            `User ${userId} joined waitlist for event ${dto.eventId} (${dto.tier} x${dto.quantity})`,
        );

        return saved;
    }

    // ─── User: Leave waitlist ──────────────────────────────────────────

    async leave(userId: string, entryId: string): Promise<WaitlistEntry> {
        const entry = await this.waitlistRepo.findOne({
            where: { id: entryId, userId },
        });
        if (!entry) {
            throw new NotFoundException('Waitlist entry not found');
        }

        if (
            entry.status !== WaitlistStatus.WAITING &&
            entry.status !== WaitlistStatus.NOTIFIED
        ) {
            throw new BadRequestException(
                `Cannot cancel a waitlist entry with status ${entry.status}`,
            );
        }

        entry.status = WaitlistStatus.CANCELLED;
        const saved = await this.waitlistRepo.save(entry);

        this.auditLog.log({
            action: 'WAITLIST_CANCELLED',
            entityType: 'WaitlistEntry',
            entityId: saved.id,
            userId,
        });

        return saved;
    }

    // ─── User: My waitlist entries ─────────────────────────────────────

    async findMyEntries(
        userId: string,
        query: QueryWaitlistDto,
    ): Promise<{ data: WaitlistEntry[]; total: number }> {
        const where: Record<string, unknown> = { userId };
        if (query.status) where.status = query.status;
        if (query.eventId) where.eventId = query.eventId;
        if (query.tier) where.tier = query.tier;

        const [data, total] = await this.waitlistRepo.findAndCount({
            where,
            relations: ['event'],
            order: { createdAt: 'DESC' },
            skip: (query.page - 1) * query.limit,
            take: query.limit,
        });

        return { data, total };
    }

    // ─── Admin: List waitlist entries for an event ─────────────────────

    async findByEvent(
        eventId: string,
        query: QueryWaitlistDto,
    ): Promise<{ data: WaitlistEntry[]; total: number }> {
        const where: Record<string, unknown> = { eventId };
        if (query.status) where.status = query.status;
        if (query.tier) where.tier = query.tier;

        const [data, total] = await this.waitlistRepo.findAndCount({
            where,
            relations: ['user'],
            order: { createdAt: 'ASC' }, // FIFO
            skip: (query.page - 1) * query.limit,
            take: query.limit,
        });

        return { data, total };
    }

    // ─── Admin: Expire stale offers ────────────────────────────────────

    async expireStaleOffers(): Promise<number> {
        const result = await this.waitlistRepo
            .createQueryBuilder()
            .update(WaitlistEntry)
            .set({ status: WaitlistStatus.EXPIRED })
            .where('status = :status', { status: WaitlistStatus.NOTIFIED })
            .andWhere('offer_expires_at < NOW()')
            .execute();

        const count = result.affected ?? 0;
        if (count > 0) {
            this.logger.log(`Expired ${count} stale waitlist offers`);
        }
        return count;
    }

    // ─── Event listener: seat freed by refund ──────────────────────────

    @OnEvent('refund.processed')
    async handleRefundProcessed(payload: {
        refundId: string;
        ticketId: string;
        eventSeatId?: string;
        eventId?: string;
        userId: string;
    }) {
        if (!payload.eventId || !payload.eventSeatId) return;

        // Find the freed seat to determine its tier
        const seat = await this.eventSeatRepo.findOne({
            where: { id: payload.eventSeatId },
        });
        if (!seat || seat.status !== EventSeatStatus.AVAILABLE) return;

        // Notify the first WAITING user for this event + tier (FIFO)
        const nextEntry = await this.waitlistRepo.findOne({
            where: {
                eventId: payload.eventId,
                tier: seat.tier,
                status: WaitlistStatus.WAITING,
            },
            order: { createdAt: 'ASC' },
        });

        if (!nextEntry) {
            this.logger.debug(
                `No waitlist entries for event ${payload.eventId} tier ${seat.tier}`,
            );
            return;
        }

        nextEntry.status = WaitlistStatus.NOTIFIED;
        nextEntry.notifiedAt = new Date();
        nextEntry.offerExpiresAt = new Date(Date.now() + this.OFFER_TTL_MS);
        await this.waitlistRepo.save(nextEntry);

        this.auditLog.log({
            action: 'WAITLIST_NOTIFIED',
            entityType: 'WaitlistEntry',
            entityId: nextEntry.id,
            userId: nextEntry.userId,
            metadata: {
                eventId: payload.eventId,
                tier: seat.tier,
                eventSeatId: payload.eventSeatId,
            },
        });

        this.logger.log(
            `Notified waitlist entry ${nextEntry.id} (user ${nextEntry.userId}) for event ${payload.eventId}`,
        );

        // In production: send push notification / email here
    }
}

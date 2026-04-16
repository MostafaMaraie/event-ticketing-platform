import {
    Injectable,
    NotFoundException,
    BadRequestException,
    ConflictException,
    Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { PromoCode } from './entities/promo-code.entity';
import { CreatePromoCodeDto } from './dto/create-promo-code.dto';
import { UpdatePromoCodeDto } from './dto/update-promo-code.dto';
import { ApplyPromoCodeDto } from './dto/apply-promo-code.dto';
import { AuditLogService } from '../audit-log/audit-log.service';
import { DiscountType } from '../../common/enums';

@Injectable()
export class PromoCodesService {
    private readonly logger = new Logger(PromoCodesService.name);

    constructor(
        @InjectRepository(PromoCode)
        private readonly promoRepo: Repository<PromoCode>,
        private readonly auditLog: AuditLogService,
    ) { }

    // ─── Admin: CRUD ───────────────────────────────────────────────────

    async create(dto: CreatePromoCodeDto, adminId: string): Promise<PromoCode> {
        const normalised = dto.code.toUpperCase().trim();

        const existing = await this.promoRepo.findOne({
            where: { code: normalised },
        });
        if (existing) {
            throw new ConflictException(`Promo code "${normalised}" already exists`);
        }

        const promo = this.promoRepo.create({
            ...dto,
            code: normalised,
            eventId: dto.eventId ?? null,
            validFrom: dto.validFrom ? new Date(dto.validFrom) : null,
            validUntil: dto.validUntil ? new Date(dto.validUntil) : null,
        });

        const saved = await this.promoRepo.save(promo);

        this.auditLog.log({
            action: 'PROMO_CODE_CREATED',
            entityType: 'PromoCode',
            entityId: saved.id,
            userId: adminId,
            metadata: { code: normalised, discountType: dto.discountType, discountValue: dto.discountValue },
        });

        return saved;
    }

    async findAll(): Promise<PromoCode[]> {
        return this.promoRepo.find({
            order: { createdAt: 'DESC' },
            relations: ['event'],
        });
    }

    async findOne(id: string): Promise<PromoCode> {
        const promo = await this.promoRepo.findOne({
            where: { id },
            relations: ['event'],
        });
        if (!promo) throw new NotFoundException('Promo code not found');
        return promo;
    }

    async update(
        id: string,
        dto: UpdatePromoCodeDto,
        adminId: string,
    ): Promise<PromoCode> {
        const promo = await this.findOne(id);

        if (dto.code) {
            dto.code = dto.code.toUpperCase().trim();
            const dup = await this.promoRepo.findOne({ where: { code: dto.code } });
            if (dup && dup.id !== id) {
                throw new ConflictException(`Promo code "${dto.code}" already exists`);
            }
        }

        Object.assign(promo, dto);
        if (dto.validFrom !== undefined) {
            promo.validFrom = dto.validFrom ? new Date(dto.validFrom) : null;
        }
        if (dto.validUntil !== undefined) {
            promo.validUntil = dto.validUntil ? new Date(dto.validUntil) : null;
        }
        if (dto.eventId !== undefined) {
            promo.eventId = dto.eventId ?? null;
        }

        const saved = await this.promoRepo.save(promo);

        this.auditLog.log({
            action: 'PROMO_CODE_UPDATED',
            entityType: 'PromoCode',
            entityId: saved.id,
            userId: adminId,
        });

        return saved;
    }

    async remove(id: string, adminId: string): Promise<void> {
        const promo = await this.findOne(id);
        await this.promoRepo.remove(promo);

        this.auditLog.log({
            action: 'PROMO_CODE_DELETED',
            entityType: 'PromoCode',
            entityId: id,
            userId: adminId,
        });
    }

    // ─── User: Apply / validate a promo code ──────────────────────────

    async apply(
        dto: ApplyPromoCodeDto,
        originalAmount: number,
    ): Promise<{ discount: number; finalAmount: number; promoCodeId: string }> {
        const code = dto.code.toUpperCase().trim();

        const promo = await this.promoRepo.findOne({ where: { code } });
        if (!promo) {
            throw new NotFoundException('Invalid promo code');
        }

        this.validatePromo(promo, dto.eventId);

        const discount = this.calculateDiscount(promo, originalAmount);
        const finalAmount = Math.max(0, originalAmount - discount);

        return { discount, finalAmount, promoCodeId: promo.id };
    }

    /**
     * Called after successful payment to increment usage count.
     * Should be called transactionally with payment creation.
     */
    async incrementUsage(promoCodeId: string): Promise<void> {
        await this.promoRepo.increment({ id: promoCodeId }, 'currentUses', 1);
    }

    // ─── Private helpers ───────────────────────────────────────────────

    private validatePromo(promo: PromoCode, eventId?: string): void {
        if (!promo.isActive) {
            throw new BadRequestException('This promo code is no longer active');
        }

        const now = new Date();
        if (promo.validFrom && now < promo.validFrom) {
            throw new BadRequestException('This promo code is not yet valid');
        }
        if (promo.validUntil && now > promo.validUntil) {
            throw new BadRequestException('This promo code has expired');
        }

        if (promo.maxUses > 0 && promo.currentUses >= promo.maxUses) {
            throw new BadRequestException(
                'This promo code has reached its usage limit',
            );
        }

        // Scope check: if promo is event-specific, only valid for that event
        if (promo.eventId && eventId && promo.eventId !== eventId) {
            throw new BadRequestException(
                'This promo code is not valid for this event',
            );
        }
    }

    private calculateDiscount(promo: PromoCode, originalAmount: number): number {
        if (promo.discountType === DiscountType.PERCENTAGE) {
            return (originalAmount * Number(promo.discountValue)) / 100;
        }
        // FIXED
        return Math.min(Number(promo.discountValue), originalAmount);
    }
}

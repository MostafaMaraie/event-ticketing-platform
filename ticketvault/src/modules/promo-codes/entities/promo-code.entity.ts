import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Event } from '../../events/entities/event.entity';
import { DiscountType } from '../../../common/enums';

@Entity('promo_codes')
export class PromoCode {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index({ unique: true })
    @Column({ type: 'varchar', length: 50 })
    code: string;

    @Column({ type: 'enum', enum: DiscountType })
    discountType: DiscountType;

    /** For PERCENTAGE: 0–100.  For FIXED: dollar amount. */
    @Column({ type: 'decimal', precision: 10, scale: 2, name: 'discount_value' })
    discountValue: number;

    /** Optional: scope to a single event. Null = global. */
    @Index()
    @Column({ type: 'uuid', name: 'event_id', nullable: true })
    eventId: string | null;

    @ManyToOne(() => Event, { onDelete: 'SET NULL', nullable: true })
    @JoinColumn({ name: 'event_id' })
    event: Event | null;

    @Column({ type: 'int', name: 'max_uses', default: 0 })
    maxUses: number; // 0 = unlimited

    @Column({ type: 'int', name: 'current_uses', default: 0 })
    currentUses: number;

    @Column({ type: 'boolean', name: 'is_active', default: true })
    isActive: boolean;

    @Column({ type: 'timestamptz', name: 'valid_from', nullable: true })
    validFrom: Date | null;

    @Column({ type: 'timestamptz', name: 'valid_until', nullable: true })
    validUntil: Date | null;

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}

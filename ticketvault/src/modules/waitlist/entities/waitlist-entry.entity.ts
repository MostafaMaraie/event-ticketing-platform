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
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';
import { WaitlistStatus, SeatTier } from '../../../common/enums';

@Entity('waitlist_entries')
@Index(['eventId', 'userId', 'tier'], { unique: true })
export class WaitlistEntry {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ type: 'uuid', name: 'event_id' })
    eventId: string;

    @ManyToOne(() => Event, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'event_id' })
    event: Event;

    @Index()
    @Column({ type: 'uuid', name: 'user_id' })
    userId: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;

    /** The seat tier the user wants */
    @Column({ type: 'enum', enum: SeatTier })
    tier: SeatTier;

    @Column({ type: 'int', default: 1 })
    quantity: number;

    @Index()
    @Column({
        type: 'enum',
        enum: WaitlistStatus,
        default: WaitlistStatus.WAITING,
    })
    status: WaitlistStatus;

    /** When the user was notified of availability */
    @Column({ type: 'timestamptz', name: 'notified_at', nullable: true })
    notifiedAt: Date | null;

    /** Deadline to act after being notified */
    @Column({ type: 'timestamptz', name: 'offer_expires_at', nullable: true })
    offerExpiresAt: Date | null;

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}

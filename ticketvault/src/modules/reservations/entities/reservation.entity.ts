import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    CreateDateColumn,
    UpdateDateColumn,
    ManyToOne,
    JoinColumn,
    OneToMany,
    Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Event } from '../../events/entities/event.entity';
import { ReservationSeat } from './reservation-seat.entity';
import { ReservationStatus } from '../../../common/enums';

@Entity('reservations')
export class Reservation {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ type: 'uuid', name: 'user_id' })
    userId: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Index()
    @Column({ type: 'uuid', name: 'event_id' })
    eventId: string;

    @ManyToOne(() => Event)
    @JoinColumn({ name: 'event_id' })
    event: Event;

    @Index()
    @Column({
        type: 'enum',
        enum: ReservationStatus,
        default: ReservationStatus.PENDING,
    })
    status: ReservationStatus;

    @Column({ type: 'decimal', precision: 10, scale: 2, name: 'total_amount' })
    totalAmount: number;

    /** Reservation must be paid before this time, or it expires */
    @Column({ type: 'timestamp', name: 'expires_at' })
    expiresAt: Date;

    @OneToMany(() => ReservationSeat, (rs) => rs.reservation, { cascade: true })
    reservationSeats: ReservationSeat[];

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}

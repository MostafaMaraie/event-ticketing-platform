import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
    Index,
} from 'typeorm';
import { Event } from './event.entity';
import { Seat } from '../../seats/entities/seat.entity';
import { EventSeatStatus, SeatTier } from '../../../common/enums';

/**
 * EventSeat = per-event, bookable seat instance.
 * Generated from venue Seat records when event is published.
 * Tracks status: AVAILABLE → LOCKED → SOLD
 */
@Entity('event_seats')
@Index(['eventId', 'seatId'], { unique: true })
export class EventSeat {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index()
    @Column({ type: 'uuid', name: 'event_id' })
    eventId: string;

    @ManyToOne(() => Event, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'event_id' })
    event: Event;

    @Column({ type: 'uuid', name: 'seat_id' })
    seatId: string;

    @ManyToOne(() => Seat, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'seat_id' })
    seat: Seat;

    /** Denormalized for query performance — avoids joining Seat table for listings */
    @Column({ type: 'varchar', length: 50 })
    section: string;

    @Column({ type: 'varchar', length: 10 })
    row: string;

    @Column({ type: 'int' })
    number: number;

    @Column({ type: 'enum', enum: SeatTier })
    tier: SeatTier;

    /** Event-specific price (copied from Seat.basePrice, can be overridden) */
    @Column({ type: 'decimal', precision: 10, scale: 2 })
    price: number;

    @Index()
    @Column({
        type: 'enum',
        enum: EventSeatStatus,
        default: EventSeatStatus.AVAILABLE,
    })
    status: EventSeatStatus;

    /** The reservation that currently holds/owns this seat (nullable) */
    @Column({ type: 'uuid', name: 'reservation_id', nullable: true })
    reservationId: string | null;
}

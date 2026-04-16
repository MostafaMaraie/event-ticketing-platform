import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
} from 'typeorm';
import { Reservation } from './reservation.entity';
import { EventSeat } from '../../events/entities/event-seat.entity';

/**
 * Junction table linking a Reservation to specific EventSeats.
 * Captures the price at booking time (snapshot).
 */
@Entity('reservation_seats')
export class ReservationSeat {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Column({ type: 'uuid', name: 'reservation_id' })
    reservationId: string;

    @ManyToOne(() => Reservation, (r) => r.reservationSeats, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'reservation_id' })
    reservation: Reservation;

    @Column({ type: 'uuid', name: 'event_seat_id' })
    eventSeatId: string;

    @ManyToOne(() => EventSeat, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'event_seat_id' })
    eventSeat: EventSeat;

    /** Price snapshot at reservation time */
    @Column({ type: 'decimal', precision: 10, scale: 2, name: 'price_at_booking' })
    priceAtBooking: number;
}

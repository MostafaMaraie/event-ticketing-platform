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
import { EventSeat } from '../../events/entities/event-seat.entity';
import { Reservation } from '../../reservations/entities/reservation.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { TicketStatus } from '../../../common/enums';

@Entity('tickets')
export class Ticket {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    /** Human-readable ticket number for QR codes and display */
    @Index({ unique: true })
    @Column({ type: 'varchar', length: 20, name: 'ticket_number' })
    ticketNumber: string;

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

    @Column({ type: 'uuid', name: 'event_seat_id' })
    eventSeatId: string;

    @ManyToOne(() => EventSeat)
    @JoinColumn({ name: 'event_seat_id' })
    eventSeat: EventSeat;

    @Column({ type: 'uuid', name: 'reservation_id' })
    reservationId: string;

    @ManyToOne(() => Reservation)
    @JoinColumn({ name: 'reservation_id' })
    reservation: Reservation;

    @Column({ type: 'uuid', name: 'payment_id' })
    paymentId: string;

    @ManyToOne(() => Payment)
    @JoinColumn({ name: 'payment_id' })
    payment: Payment;

    @Index()
    @Column({
        type: 'enum',
        enum: TicketStatus,
        default: TicketStatus.ACTIVE,
    })
    status: TicketStatus;

    /** QR code payload — contains ticketNumber + a verification hash */
    @Column({ type: 'varchar', length: 500, name: 'qr_payload' })
    qrPayload: string;

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}

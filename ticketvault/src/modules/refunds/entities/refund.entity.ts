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
import { Ticket } from '../../tickets/entities/ticket.entity';
import { Payment } from '../../payments/entities/payment.entity';
import { RefundStatus } from '../../../common/enums';

@Entity('refunds')
export class Refund {
    @PrimaryGeneratedColumn('uuid')
    id: string;

    @Index({ unique: true })
    @Column({ type: 'uuid', name: 'ticket_id' })
    ticketId: string;

    @ManyToOne(() => Ticket)
    @JoinColumn({ name: 'ticket_id' })
    ticket: Ticket;

    @Index()
    @Column({ type: 'uuid', name: 'user_id' })
    userId: string;

    @ManyToOne(() => User)
    @JoinColumn({ name: 'user_id' })
    user: User;

    @Index()
    @Column({ type: 'uuid', name: 'payment_id' })
    paymentId: string;

    @ManyToOne(() => Payment)
    @JoinColumn({ name: 'payment_id' })
    payment: Payment;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    amount: number;

    @Index()
    @Column({
        type: 'enum',
        enum: RefundStatus,
        default: RefundStatus.REQUESTED,
    })
    status: RefundStatus;

    @Column({ type: 'text', nullable: true })
    reason: string | null;

    /** Admin note on approval/rejection */
    @Column({ type: 'text', name: 'admin_note', nullable: true })
    adminNote: string | null;

    /** Admin who processed the refund */
    @Column({ type: 'uuid', name: 'processed_by', nullable: true })
    processedBy: string | null;

    @CreateDateColumn({ name: 'created_at' })
    createdAt: Date;

    @UpdateDateColumn({ name: 'updated_at' })
    updatedAt: Date;
}

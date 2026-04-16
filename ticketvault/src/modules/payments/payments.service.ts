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
import { v4 as uuidv4 } from 'uuid';

import { Payment } from './entities/payment.entity';
import { ReservationsService } from '../reservations/reservations.service';
import { Reservation } from '../reservations/entities/reservation.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentStatus, ReservationStatus } from '../../common/enums';

@Injectable()
export class PaymentsService {
    private readonly logger = new Logger(PaymentsService.name);

    constructor(
        @InjectRepository(Payment)
        private readonly paymentRepo: Repository<Payment>,
        @InjectRepository(Reservation)
        private readonly reservationRepo: Repository<Reservation>,
        private readonly reservationsService: ReservationsService,
        private readonly eventEmitter: EventEmitter2,
    ) { }

    async createPayment(userId: string, dto: CreatePaymentDto): Promise<Payment> {
        // Idempotency: if a payment with this key already exists, return it
        const existing = await this.paymentRepo.findOne({
            where: { idempotencyKey: dto.idempotencyKey },
        });
        if (existing) {
            return existing;
        }

        // Validate reservation
        const reservation = await this.reservationRepo.findOne({
            where: { id: dto.reservationId },
        });
        if (!reservation) {
            throw new NotFoundException('Reservation not found');
        }

        if (reservation.userId !== userId) {
            throw new BadRequestException('This reservation does not belong to you');
        }

        if (reservation.status !== ReservationStatus.PENDING) {
            throw new BadRequestException(
                `Cannot pay for reservation with status ${reservation.status}`,
            );
        }

        if (reservation.expiresAt < new Date()) {
            throw new BadRequestException(
                'Reservation has expired. Please create a new reservation.',
            );
        }

        // Check for existing completed payment for this reservation
        const existingPayment = await this.paymentRepo.findOne({
            where: {
                reservationId: dto.reservationId,
                status: PaymentStatus.COMPLETED,
            },
        });
        if (existingPayment) {
            throw new ConflictException('Reservation already paid');
        }

        // Create payment record
        const payment = this.paymentRepo.create({
            userId,
            reservationId: dto.reservationId,
            amount: reservation.totalAmount,
            currency: 'USD',
            status: PaymentStatus.PROCESSING,
            idempotencyKey: dto.idempotencyKey,
        });
        const savedPayment = await this.paymentRepo.save(payment);

        // Mock payment gateway processing
        const success = await this.mockPaymentGateway(savedPayment);

        if (success) {
            savedPayment.status = PaymentStatus.COMPLETED;
            savedPayment.gatewayRef = `mock_${uuidv4()}`;
            await this.paymentRepo.save(savedPayment);

            // Confirm the reservation → seats become SOLD
            await this.reservationsService.confirmReservation(dto.reservationId);

            // Emit event for downstream consumers (tickets, notifications, audit)
            this.eventEmitter.emit('payment.completed', {
                paymentId: savedPayment.id,
                reservationId: dto.reservationId,
                userId,
            });

            this.logger.log(
                `Payment ${savedPayment.id} completed for reservation ${dto.reservationId}`,
            );
        } else {
            savedPayment.status = PaymentStatus.FAILED;
            await this.paymentRepo.save(savedPayment);

            this.logger.warn(
                `Payment ${savedPayment.id} failed for reservation ${dto.reservationId}`,
            );

            throw new BadRequestException('Payment processing failed. Please try again.');
        }

        return savedPayment;
    }

    async findByUser(userId: string): Promise<Payment[]> {
        return this.paymentRepo.find({
            where: { userId },
            relations: ['reservation'],
            order: { createdAt: 'DESC' },
        });
    }

    async findOne(id: string, userId?: string): Promise<Payment> {
        const where: Record<string, unknown> = { id };
        if (userId) where.userId = userId;

        const payment = await this.paymentRepo.findOne({
            where,
            relations: ['reservation'],
        });
        if (!payment) {
            throw new NotFoundException('Payment not found');
        }
        return payment;
    }

    // ─── Mock gateway ─────────────────────────────────────────────────

    /**
     * Simulates a payment gateway call.
     * In production, replace with Stripe/PayPal SDK integration.
     * Returns true for success (95% of the time for realistic testing).
     */
    private async mockPaymentGateway(_payment: Payment): Promise<boolean> {
        // Simulate network latency
        await new Promise((resolve) => setTimeout(resolve, 200));
        // 95% success rate for realistic testing
        return Math.random() < 0.95;
    }
}

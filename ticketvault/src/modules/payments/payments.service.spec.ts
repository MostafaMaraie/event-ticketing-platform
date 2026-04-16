import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

// Mock uuid before it's imported by the service (ESM module)
jest.mock('uuid', () => ({
    v4: () => 'mock-uuid-v4',
}));

import { PaymentsService } from './payments.service';
import { Payment } from './entities/payment.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { ReservationsService } from '../reservations/reservations.service';
import { PaymentStatus, ReservationStatus } from '../../common/enums';

describe('PaymentsService', () => {
    let service: PaymentsService;

    const mockPaymentRepo = {
        create: jest.fn(),
        save: jest.fn(),
        find: jest.fn(),
        findOne: jest.fn(),
    };

    const mockReservationRepo = {
        findOne: jest.fn(),
    };

    const mockReservationsService = {
        confirmReservation: jest.fn(),
    };

    const mockEventEmitter = {
        emit: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PaymentsService,
                { provide: getRepositoryToken(Payment), useValue: mockPaymentRepo },
                { provide: getRepositoryToken(Reservation), useValue: mockReservationRepo },
                { provide: ReservationsService, useValue: mockReservationsService },
                { provide: EventEmitter2, useValue: mockEventEmitter },
            ],
        }).compile();

        service = module.get<PaymentsService>(PaymentsService);
        jest.clearAllMocks();
    });

    describe('createPayment', () => {
        const userId = 'user-1';
        const dto = {
            reservationId: 'res-1',
            idempotencyKey: 'idem-123',
        };

        const pendingReservation = {
            id: 'res-1',
            userId: 'user-1',
            status: ReservationStatus.PENDING,
            totalAmount: 200,
            expiresAt: new Date(Date.now() + 600_000), // 10 min from now
        };

        it('should return existing payment for duplicate idempotency key', async () => {
            const existing = {
                id: 'pay-1',
                idempotencyKey: 'idem-123',
                status: PaymentStatus.COMPLETED,
            };
            mockPaymentRepo.findOne
                .mockResolvedValueOnce(existing); // idempotency check

            const result = await service.createPayment(userId, dto as any);
            expect(result).toEqual(existing);
            expect(mockReservationRepo.findOne).not.toHaveBeenCalled();
        });

        it('should throw NotFoundException if reservation does not exist', async () => {
            mockPaymentRepo.findOne.mockResolvedValueOnce(null); // no idempotency match
            mockReservationRepo.findOne.mockResolvedValue(null);

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                NotFoundException,
            );
        });

        it('should throw BadRequestException if reservation belongs to another user', async () => {
            mockPaymentRepo.findOne.mockResolvedValueOnce(null);
            mockReservationRepo.findOne.mockResolvedValue({
                ...pendingReservation,
                userId: 'other-user',
            });

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw BadRequestException for non-PENDING reservation', async () => {
            mockPaymentRepo.findOne.mockResolvedValueOnce(null);
            mockReservationRepo.findOne.mockResolvedValue({
                ...pendingReservation,
                status: ReservationStatus.CONFIRMED,
            });

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw BadRequestException for expired reservation', async () => {
            mockPaymentRepo.findOne.mockResolvedValueOnce(null);
            mockReservationRepo.findOne.mockResolvedValue({
                ...pendingReservation,
                expiresAt: new Date(Date.now() - 60_000), // expired 1 min ago
            });

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw ConflictException if reservation already has completed payment', async () => {
            mockPaymentRepo.findOne
                .mockResolvedValueOnce(null) // no idempotency match
                .mockResolvedValueOnce({ id: 'pay-old', status: PaymentStatus.COMPLETED }); // existing completed
            mockReservationRepo.findOne.mockResolvedValue(pendingReservation);

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                ConflictException,
            );
        });

        it('should complete payment, confirm reservation, and emit event on gateway success', async () => {
            mockPaymentRepo.findOne
                .mockResolvedValueOnce(null) // no idempotency match
                .mockResolvedValueOnce(null); // no existing completed payment
            mockReservationRepo.findOne.mockResolvedValue(pendingReservation);

            const createdPayment = {
                id: 'pay-1',
                userId,
                reservationId: 'res-1',
                amount: 200,
                status: PaymentStatus.PROCESSING,
            };
            mockPaymentRepo.create.mockReturnValue(createdPayment);
            mockPaymentRepo.save.mockResolvedValue(createdPayment);

            // Mock the private mockPaymentGateway to always succeed
            jest
                .spyOn(service as any, 'mockPaymentGateway')
                .mockResolvedValue(true);

            mockReservationsService.confirmReservation.mockResolvedValue(undefined);

            const result = await service.createPayment(userId, dto as any);
            expect(result.status).toBe(PaymentStatus.COMPLETED);
            expect(mockReservationsService.confirmReservation).toHaveBeenCalledWith('res-1');
            expect(mockEventEmitter.emit).toHaveBeenCalledWith(
                'payment.completed',
                expect.objectContaining({
                    paymentId: 'pay-1',
                    reservationId: 'res-1',
                    userId,
                }),
            );
        });

        it('should mark payment as FAILED and throw on gateway failure', async () => {
            mockPaymentRepo.findOne
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce(null);
            mockReservationRepo.findOne.mockResolvedValue(pendingReservation);

            const createdPayment = {
                id: 'pay-1',
                userId,
                status: PaymentStatus.PROCESSING,
            };
            mockPaymentRepo.create.mockReturnValue(createdPayment);
            mockPaymentRepo.save.mockResolvedValue(createdPayment);

            jest
                .spyOn(service as any, 'mockPaymentGateway')
                .mockResolvedValue(false);

            await expect(service.createPayment(userId, dto as any)).rejects.toThrow(
                BadRequestException,
            );
            expect(createdPayment.status).toBe(PaymentStatus.FAILED);
            expect(mockReservationsService.confirmReservation).not.toHaveBeenCalled();
            expect(mockEventEmitter.emit).not.toHaveBeenCalled();
        });
    });

    describe('findByUser', () => {
        it('should return payments for user ordered by createdAt DESC', async () => {
            const payments = [{ id: 'p-1' }, { id: 'p-2' }];
            mockPaymentRepo.find.mockResolvedValue(payments);

            const result = await service.findByUser('user-1');
            expect(result).toEqual(payments);
            expect(mockPaymentRepo.find).toHaveBeenCalledWith({
                where: { userId: 'user-1' },
                relations: ['reservation'],
                order: { createdAt: 'DESC' },
            });
        });
    });

    describe('findOne', () => {
        it('should return payment by id', async () => {
            const payment = { id: 'pay-1', userId: 'user-1' };
            mockPaymentRepo.findOne.mockResolvedValue(payment);

            const result = await service.findOne('pay-1');
            expect(result).toEqual(payment);
        });

        it('should scope by userId when provided', async () => {
            mockPaymentRepo.findOne.mockResolvedValue(null);

            await expect(service.findOne('pay-1', 'user-1')).rejects.toThrow(
                NotFoundException,
            );
            expect(mockPaymentRepo.findOne).toHaveBeenCalledWith({
                where: { id: 'pay-1', userId: 'user-1' },
                relations: ['reservation'],
            });
        });

        it('should throw NotFoundException if payment does not exist', async () => {
            mockPaymentRepo.findOne.mockResolvedValue(null);
            await expect(service.findOne('missing')).rejects.toThrow(
                NotFoundException,
            );
        });
    });
});

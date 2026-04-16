import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';

import { TicketsService } from './tickets.service';
import { Ticket } from './entities/ticket.entity';
import { Reservation } from '../reservations/entities/reservation.entity';
import { Payment } from '../payments/entities/payment.entity';
import { TicketStatus } from '../../common/enums';

describe('TicketsService', () => {
    let service: TicketsService;

    const mockTicketRepo = {
        create: jest.fn(),
        save: jest.fn(),
        find: jest.fn(),
        findOne: jest.fn(),
        count: jest.fn(),
    };

    const mockReservationRepo = {
        findOne: jest.fn(),
    };

    const mockPaymentRepo = {};

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                TicketsService,
                { provide: getRepositoryToken(Ticket), useValue: mockTicketRepo },
                { provide: getRepositoryToken(Reservation), useValue: mockReservationRepo },
                { provide: getRepositoryToken(Payment), useValue: mockPaymentRepo },
            ],
        }).compile();

        service = module.get<TicketsService>(TicketsService);
        jest.clearAllMocks();
    });

    describe('handlePaymentCompleted', () => {
        const payload = {
            paymentId: 'pay-1',
            reservationId: 'res-1',
            userId: 'user-1',
        };

        it('should generate tickets for each reservation seat', async () => {
            mockTicketRepo.count.mockResolvedValue(0);
            mockReservationRepo.findOne.mockResolvedValue({
                id: 'res-1',
                eventId: 'evt-1',
                reservationSeats: [
                    { eventSeatId: 'es-1' },
                    { eventSeatId: 'es-2' },
                ],
            });
            mockTicketRepo.create.mockImplementation((v) => v);
            mockTicketRepo.save.mockImplementation((v) => Promise.resolve(v));

            await service.handlePaymentCompleted(payload);

            expect(mockTicketRepo.create).toHaveBeenCalledTimes(2);
            expect(mockTicketRepo.save).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({
                        userId: 'user-1',
                        eventId: 'evt-1',
                        paymentId: 'pay-1',
                        status: TicketStatus.ACTIVE,
                    }),
                ]),
            );
        });

        it('should skip if tickets already exist (idempotent)', async () => {
            mockTicketRepo.count.mockResolvedValue(2);

            await service.handlePaymentCompleted(payload);

            expect(mockReservationRepo.findOne).not.toHaveBeenCalled();
            expect(mockTicketRepo.create).not.toHaveBeenCalled();
        });

        it('should handle missing reservation gracefully', async () => {
            mockTicketRepo.count.mockResolvedValue(0);
            mockReservationRepo.findOne.mockResolvedValue(null);

            // Should not throw — logs error instead
            await expect(
                service.handlePaymentCompleted(payload),
            ).resolves.toBeUndefined();
            expect(mockTicketRepo.create).not.toHaveBeenCalled();
        });
    });

    describe('findByUser', () => {
        it('should return tickets for user', async () => {
            const tickets = [{ id: 't-1' }, { id: 't-2' }];
            mockTicketRepo.find.mockResolvedValue(tickets);

            const result = await service.findByUser('user-1');
            expect(result).toEqual(tickets);
            expect(mockTicketRepo.find).toHaveBeenCalledWith({
                where: { userId: 'user-1' },
                relations: ['event', 'eventSeat'],
                order: { createdAt: 'DESC' },
            });
        });
    });

    describe('findOne', () => {
        it('should return ticket by id', async () => {
            const ticket = { id: 't-1' };
            mockTicketRepo.findOne.mockResolvedValue(ticket);

            const result = await service.findOne('t-1');
            expect(result).toEqual(ticket);
        });

        it('should scope by userId when provided', async () => {
            mockTicketRepo.findOne.mockResolvedValue(null);

            await expect(service.findOne('t-1', 'user-1')).rejects.toThrow(
                NotFoundException,
            );
            expect(mockTicketRepo.findOne).toHaveBeenCalledWith({
                where: { id: 't-1', userId: 'user-1' },
                relations: ['event', 'eventSeat'],
            });
        });

        it('should throw NotFoundException if not found', async () => {
            mockTicketRepo.findOne.mockResolvedValue(null);
            await expect(service.findOne('missing')).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('findByEvent', () => {
        it('should return tickets for event', async () => {
            const tickets = [{ id: 't-1' }];
            mockTicketRepo.find.mockResolvedValue(tickets);

            const result = await service.findByEvent('evt-1');
            expect(result).toEqual(tickets);
            expect(mockTicketRepo.find).toHaveBeenCalledWith({
                where: { eventId: 'evt-1' },
                relations: ['eventSeat'],
                order: { createdAt: 'ASC' },
            });
        });
    });

    describe('validate', () => {
        it('should validate ACTIVE ticket and mark as USED', async () => {
            const ticket = {
                id: 't-1',
                status: TicketStatus.ACTIVE,
                qrPayload: 'TV-AABB1122:hmac1234',
            };
            mockTicketRepo.findOne.mockResolvedValue(ticket);
            mockTicketRepo.save.mockImplementation((v) => Promise.resolve(v));

            const result = await service.validate({ payload: 'TV-AABB1122:hmac1234' });
            expect(result.valid).toBe(true);
            expect(result.ticket!.status).toBe(TicketStatus.USED);
            expect(mockTicketRepo.save).toHaveBeenCalled();
        });

        it('should reject already USED ticket', async () => {
            const ticket = {
                id: 't-1',
                status: TicketStatus.USED,
                qrPayload: 'TV-AABB1122:hmac1234',
            };
            mockTicketRepo.findOne.mockResolvedValue(ticket);

            const result = await service.validate({ payload: 'TV-AABB1122:hmac1234' });
            expect(result.valid).toBe(false);
            expect(result.reason).toBe('Ticket has already been used');
        });

        it('should reject CANCELLED ticket', async () => {
            const ticket = {
                id: 't-1',
                status: TicketStatus.CANCELLED,
            };
            mockTicketRepo.findOne.mockResolvedValue(ticket);

            const result = await service.validate({ payload: 'some-payload' });
            expect(result.valid).toBe(false);
            expect(result.reason).toContain('CANCELLED');
        });

        it('should return not found when ticket does not exist', async () => {
            mockTicketRepo.findOne.mockResolvedValue(null);

            const result = await service.validate({ payload: 'nonexistent' });
            expect(result.valid).toBe(false);
            expect(result.reason).toBe('Ticket not found');
        });

        it('should fall back to ticket number lookup when QR payload not found', async () => {
            mockTicketRepo.findOne
                .mockResolvedValueOnce(null) // first by qrPayload
                .mockResolvedValueOnce({
                    id: 't-1',
                    status: TicketStatus.ACTIVE,
                    ticketNumber: 'TV-AABB1122',
                }); // then by ticketNumber
            mockTicketRepo.save.mockImplementation((v) => Promise.resolve(v));

            const result = await service.validate({ payload: 'TV-AABB1122' });
            expect(result.valid).toBe(true);
            expect(mockTicketRepo.findOne).toHaveBeenCalledTimes(2);
        });
    });
});

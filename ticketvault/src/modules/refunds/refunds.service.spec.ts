import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';

import { RefundsService } from './refunds.service';
import { Refund } from './entities/refund.entity';
import { Ticket } from '../tickets/entities/ticket.entity';
import { Payment } from '../payments/entities/payment.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
    RefundStatus,
    TicketStatus,
    EventSeatStatus,
    EventStatus,
} from '../../common/enums';

describe('RefundsService', () => {
    let service: RefundsService;

    const mockRefundRepo = {
        create: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
        findAndCount: jest.fn(),
    };

    const mockTicketRepo = {
        findOne: jest.fn(),
        find: jest.fn(),
        update: jest.fn(),
    };

    const mockPaymentRepo = {
        update: jest.fn(),
    };

    const mockEventSeatRepo = {
        update: jest.fn(),
    };

    const mockAuditLog = {
        log: jest.fn(),
    };

    const mockEventEmitter = {
        emit: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                RefundsService,
                { provide: getRepositoryToken(Refund), useValue: mockRefundRepo },
                { provide: getRepositoryToken(Ticket), useValue: mockTicketRepo },
                { provide: getRepositoryToken(Payment), useValue: mockPaymentRepo },
                { provide: getRepositoryToken(EventSeat), useValue: mockEventSeatRepo },
                { provide: AuditLogService, useValue: mockAuditLog },
                { provide: EventEmitter2, useValue: mockEventEmitter },
            ],
        }).compile();

        service = module.get<RefundsService>(RefundsService);
        jest.clearAllMocks();
    });

    describe('requestRefund', () => {
        const userId = 'user-1';
        const dto = { ticketId: 'ticket-1', reason: 'Cannot attend' };

        it('should create a refund request for an active ticket', async () => {
            const ticket = {
                id: 'ticket-1',
                userId,
                status: TicketStatus.ACTIVE,
                paymentId: 'pay-1',
                event: { status: EventStatus.PUBLISHED },
                eventSeat: { price: 150 },
            };

            mockTicketRepo.findOne.mockResolvedValue(ticket);
            mockRefundRepo.findOne.mockResolvedValue(null);
            mockRefundRepo.create.mockReturnValue({ id: 'refund-1', ...dto });
            mockRefundRepo.save.mockResolvedValue({
                id: 'refund-1',
                ticketId: 'ticket-1',
                userId,
                paymentId: 'pay-1',
                amount: 150,
                status: RefundStatus.REQUESTED,
            });

            const result = await service.requestRefund(userId, dto);
            expect(result.status).toBe(RefundStatus.REQUESTED);
            expect(mockAuditLog.log).toHaveBeenCalledWith(
                expect.objectContaining({ action: 'REFUND_REQUESTED' }),
            );
        });

        it('should throw NotFoundException if ticket not found', async () => {
            mockTicketRepo.findOne.mockResolvedValue(null);
            await expect(service.requestRefund(userId, dto)).rejects.toThrow(
                NotFoundException,
            );
        });

        it('should throw BadRequestException if ticket not owned by user', async () => {
            mockTicketRepo.findOne.mockResolvedValue({
                id: 'ticket-1',
                userId: 'other-user',
                status: TicketStatus.ACTIVE,
            });
            await expect(service.requestRefund(userId, dto)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw BadRequestException for non-ACTIVE ticket', async () => {
            mockTicketRepo.findOne.mockResolvedValue({
                id: 'ticket-1',
                userId,
                status: TicketStatus.USED,
            });
            await expect(service.requestRefund(userId, dto)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw BadRequestException for completed event', async () => {
            mockTicketRepo.findOne.mockResolvedValue({
                id: 'ticket-1',
                userId,
                status: TicketStatus.ACTIVE,
                event: { status: EventStatus.COMPLETED },
            });
            await expect(service.requestRefund(userId, dto)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw ConflictException if refund already exists', async () => {
            mockTicketRepo.findOne.mockResolvedValue({
                id: 'ticket-1',
                userId,
                status: TicketStatus.ACTIVE,
                event: { status: EventStatus.PUBLISHED },
                eventSeat: { price: 150 },
            });
            mockRefundRepo.findOne.mockResolvedValue({
                id: 'existing-refund',
                status: RefundStatus.REQUESTED,
            });
            await expect(service.requestRefund(userId, dto)).rejects.toThrow(
                ConflictException,
            );
        });
    });

    describe('processRefund', () => {
        const adminId = 'admin-1';
        const refundId = 'refund-1';

        it('should reject a refund', async () => {
            const refund = {
                id: refundId,
                status: RefundStatus.REQUESTED,
                ticket: {},
            };
            mockRefundRepo.findOne.mockResolvedValue(refund);
            mockRefundRepo.save.mockResolvedValue({
                ...refund,
                status: RefundStatus.REJECTED,
                processedBy: adminId,
            });

            const result = await service.processRefund(adminId, refundId, {
                decision: 'REJECT' as any,
                adminNote: 'Policy violation',
            });

            expect(result.status).toBe(RefundStatus.REJECTED);
        });

        it('should throw NotFoundException for missing refund', async () => {
            mockRefundRepo.findOne.mockResolvedValue(null);
            await expect(
                service.processRefund(adminId, refundId, { decision: 'APPROVE' as any }),
            ).rejects.toThrow(NotFoundException);
        });

        it('should throw BadRequestException for already processed refund', async () => {
            mockRefundRepo.findOne.mockResolvedValue({
                id: refundId,
                status: RefundStatus.PROCESSED,
            });
            await expect(
                service.processRefund(adminId, refundId, { decision: 'APPROVE' as any }),
            ).rejects.toThrow(BadRequestException);
        });
    });
});

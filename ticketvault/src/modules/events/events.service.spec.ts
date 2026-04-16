import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { EventsService } from './events.service';
import { Event } from './entities/event.entity';
import { EventSeat } from './entities/event-seat.entity';
import { VenuesService } from '../venues/venues.service';
import { SeatsService } from '../seats/seats.service';
import {
    EventStatus,
    EventSeatStatus,
    EventCategory,
    SeatTier,
} from '../../common/enums';

describe('EventsService', () => {
    let service: EventsService;

    const mockEventRepo = {
        create: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
        count: jest.fn(),
    };

    const mockEventSeatRepo = {
        find: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        createQueryBuilder: jest.fn(),
    };

    const mockVenuesService = {
        findOne: jest.fn(),
    };

    const mockSeatsService = {
        findActiveByVenue: jest.fn(),
    };

    const mockDataSource = {
        transaction: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                EventsService,
                { provide: getRepositoryToken(Event), useValue: mockEventRepo },
                { provide: getRepositoryToken(EventSeat), useValue: mockEventSeatRepo },
                { provide: VenuesService, useValue: mockVenuesService },
                { provide: SeatsService, useValue: mockSeatsService },
                { provide: DataSource, useValue: mockDataSource },
            ],
        }).compile();

        service = module.get<EventsService>(EventsService);
        jest.clearAllMocks();
    });

    describe('create', () => {
        const dto = {
            title: 'Concert',
            category: EventCategory.CONCERT,
            venueId: 'venue-1',
            startDate: '2025-09-01T18:00:00Z',
            endDate: '2025-09-01T22:00:00Z',
        };

        it('should create a DRAFT event', async () => {
            const created = { id: 'evt-1', ...dto, status: EventStatus.DRAFT };
            mockVenuesService.findOne.mockResolvedValue({ id: 'venue-1' });
            mockEventRepo.create.mockReturnValue(created);
            mockEventRepo.save.mockResolvedValue(created);

            const result = await service.create(dto as any);
            expect(result.status).toBe(EventStatus.DRAFT);
            expect(mockVenuesService.findOne).toHaveBeenCalledWith('venue-1');
        });

        it('should throw BadRequestException if endDate <= startDate', async () => {
            mockVenuesService.findOne.mockResolvedValue({ id: 'venue-1' });
            const badDto = { ...dto, endDate: '2025-09-01T17:00:00Z' };

            await expect(service.create(badDto as any)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw if venue does not exist', async () => {
            mockVenuesService.findOne.mockRejectedValue(
                new NotFoundException('Venue not found'),
            );

            await expect(service.create(dto as any)).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('findOne', () => {
        it('should return event with venue relation', async () => {
            const event = { id: 'evt-1', venue: { id: 'v-1' } };
            mockEventRepo.findOne.mockResolvedValue(event);

            const result = await service.findOne('evt-1');
            expect(result).toEqual(event);
            expect(mockEventRepo.findOne).toHaveBeenCalledWith({
                where: { id: 'evt-1' },
                relations: ['venue'],
            });
        });

        it('should throw NotFoundException if event does not exist', async () => {
            mockEventRepo.findOne.mockResolvedValue(null);
            await expect(service.findOne('missing')).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('update – status transitions', () => {
        const draftEvent = {
            id: 'evt-1',
            status: EventStatus.DRAFT,
            venueId: 'v-1',
            startDate: new Date('2025-09-01T18:00:00Z'),
            endDate: new Date('2025-09-01T22:00:00Z'),
        };

        beforeEach(() => {
            mockEventRepo.findOne.mockResolvedValue({ ...draftEvent });
        });

        it('should allow DRAFT → PUBLISHED and generate EventSeats', async () => {
            const seats = [
                {
                    id: 's-1',
                    section: 'A',
                    row: '1',
                    number: 1,
                    tier: SeatTier.VIP,
                    basePrice: 100,
                },
            ];
            mockSeatsService.findActiveByVenue.mockResolvedValue(seats);
            mockEventSeatRepo.create.mockImplementation((v) => v);

            const mockQb = {
                insert: jest.fn().mockReturnThis(),
                into: jest.fn().mockReturnThis(),
                values: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue(undefined),
            };
            mockEventSeatRepo.createQueryBuilder.mockReturnValue(mockQb);

            mockEventRepo.save.mockImplementation((e) => Promise.resolve(e));

            const result = await service.update('evt-1', {
                status: EventStatus.PUBLISHED,
            } as any);

            expect(result.status).toBe(EventStatus.PUBLISHED);
            expect(mockSeatsService.findActiveByVenue).toHaveBeenCalledWith('v-1');
            expect(mockEventSeatRepo.create).toHaveBeenCalled();
        });

        it('should throw on DRAFT → COMPLETED (invalid transition)', async () => {
            await expect(
                service.update('evt-1', { status: EventStatus.COMPLETED } as any),
            ).rejects.toThrow(BadRequestException);
        });

        it('should throw on CANCELLED → PUBLISHED (terminal state)', async () => {
            mockEventRepo.findOne.mockResolvedValue({
                ...draftEvent,
                status: EventStatus.CANCELLED,
            });

            await expect(
                service.update('evt-1', { status: EventStatus.PUBLISHED } as any),
            ).rejects.toThrow(BadRequestException);
        });

        it('should throw when publishing event with no active seats', async () => {
            mockSeatsService.findActiveByVenue.mockResolvedValue([]);

            await expect(
                service.update('evt-1', { status: EventStatus.PUBLISHED } as any),
            ).rejects.toThrow(BadRequestException);
        });
    });

    describe('update – date validation', () => {
        it('should throw if updated dates make endDate <= startDate', async () => {
            mockEventRepo.findOne.mockResolvedValue({
                id: 'evt-1',
                status: EventStatus.DRAFT,
                startDate: new Date('2025-09-01T18:00:00Z'),
                endDate: new Date('2025-09-01T22:00:00Z'),
            });

            await expect(
                service.update('evt-1', {
                    endDate: '2025-09-01T17:00:00Z',
                } as any),
            ).rejects.toThrow(BadRequestException);
        });
    });

    describe('getEventSeats', () => {
        it('should return seats with optional status filter', async () => {
            mockEventRepo.findOne.mockResolvedValue({ id: 'evt-1' });
            const seats = [{ id: 'es-1', status: EventSeatStatus.AVAILABLE }];
            mockEventSeatRepo.find.mockResolvedValue(seats);

            const result = await service.getEventSeats(
                'evt-1',
                EventSeatStatus.AVAILABLE,
            );
            expect(result).toEqual(seats);
            expect(mockEventSeatRepo.find).toHaveBeenCalledWith({
                where: { eventId: 'evt-1', status: EventSeatStatus.AVAILABLE },
                order: { section: 'ASC', row: 'ASC', number: 'ASC' },
            });
        });

        it('should throw if event does not exist', async () => {
            mockEventRepo.findOne.mockResolvedValue(null);
            await expect(service.getEventSeats('missing')).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('getAvailableSeatsCount', () => {
        it('should return count of AVAILABLE seats', async () => {
            mockEventSeatRepo.count.mockResolvedValue(42);

            const result = await service.getAvailableSeatsCount('evt-1');
            expect(result).toBe(42);
            expect(mockEventSeatRepo.count).toHaveBeenCalledWith({
                where: { eventId: 'evt-1', status: EventSeatStatus.AVAILABLE },
            });
        });
    });
});

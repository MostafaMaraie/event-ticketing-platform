import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';

import { ReservationsService } from './reservations.service';
import { Reservation } from './entities/reservation.entity';
import { ReservationSeat } from './entities/reservation-seat.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { Event } from '../events/entities/event.entity';
import {
    ReservationStatus,
    EventSeatStatus,
    EventStatus,
} from '../../common/enums';

// Mock ioredis before it's imported by the service
jest.mock('ioredis', () => {
    return jest.fn().mockImplementation(() => ({
        set: jest.fn(),
        del: jest.fn(),
    }));
});

describe('ReservationsService', () => {
    let service: ReservationsService;
    let redisMock: { set: jest.Mock; del: jest.Mock };

    const mockReservationRepo = {
        create: jest.fn(),
        save: jest.fn(),
        findOne: jest.fn(),
        createQueryBuilder: jest.fn(),
    };

    const mockReservationSeatRepo = {
        create: jest.fn(),
        save: jest.fn(),
    };

    const mockEventSeatRepo = {
        createQueryBuilder: jest.fn(),
    };

    const mockEventRepo = {
        findOne: jest.fn(),
    };

    // Transaction manager mock helper
    const createManagerMock = () => {
        const repos: Record<string, any> = {};
        return {
            getRepository: jest.fn((entity) => {
                const name = entity.name || entity;
                if (!repos[name]) repos[name] = {};
                return repos[name];
            }),
            repos,
        };
    };

    const mockDataSource = {
        transaction: jest.fn(),
    };

    const mockConfigService = {
        get: jest.fn((key: string) => {
            const vals: Record<string, any> = {
                'redis.host': 'localhost',
                'redis.port': 6379,
                'redis.password': undefined,
            };
            return vals[key];
        }),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ReservationsService,
                { provide: getRepositoryToken(Reservation), useValue: mockReservationRepo },
                { provide: getRepositoryToken(ReservationSeat), useValue: mockReservationSeatRepo },
                { provide: getRepositoryToken(EventSeat), useValue: mockEventSeatRepo },
                { provide: getRepositoryToken(Event), useValue: mockEventRepo },
                { provide: DataSource, useValue: mockDataSource },
                { provide: ConfigService, useValue: mockConfigService },
            ],
        }).compile();

        service = module.get<ReservationsService>(ReservationsService);

        // Access the mocked Redis instance
        redisMock = (service as any).redis;

        jest.clearAllMocks();
    });

    describe('create', () => {
        const userId = 'user-1';
        const dto = { eventId: 'evt-1', eventSeatIds: ['es-1', 'es-2'] };

        it('should throw NotFoundException if event does not exist', async () => {
            mockEventRepo.findOne.mockResolvedValue(null);

            await expect(service.create(userId, dto as any)).rejects.toThrow(
                NotFoundException,
            );
        });

        it('should throw BadRequestException if event is not PUBLISHED', async () => {
            mockEventRepo.findOne.mockResolvedValue({
                id: 'evt-1',
                status: EventStatus.DRAFT,
            });

            await expect(service.create(userId, dto as any)).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should throw ConflictException if Redis seat lock fails', async () => {
            mockEventRepo.findOne.mockResolvedValue({
                id: 'evt-1',
                status: EventStatus.PUBLISHED,
            });
            // First lock succeeds, second fails
            redisMock.set
                .mockResolvedValueOnce('OK')
                .mockResolvedValueOnce(null);

            await expect(service.create(userId, dto as any)).rejects.toThrow(
                ConflictException,
            );
            // Redis lock should be released for the first seat
            expect(redisMock.del).toHaveBeenCalled();
        });

        it('should deduplicate seat IDs', async () => {
            const dupeDto = { eventId: 'evt-1', eventSeatIds: ['es-1', 'es-1'] };
            mockEventRepo.findOne.mockResolvedValue({
                id: 'evt-1',
                status: EventStatus.PUBLISHED,
            });
            // Only 1 unique seat, so only 1 Redis lock call
            redisMock.set.mockResolvedValue('OK');

            const mockManager = createManagerMock();
            const esSelectQb = {
                setLock: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([
                    { id: 'es-1', status: EventSeatStatus.AVAILABLE, price: 50 },
                ]),
            };
            const esUpdateQb = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue(undefined),
            };
            let esQbCallCount = 0;
            mockManager.getRepository.mockImplementation((entity: any) => {
                const name = entity.name || entity;
                if (name === 'EventSeat') {
                    return {
                        createQueryBuilder: jest.fn().mockImplementation(() => {
                            esQbCallCount++;
                            return esQbCallCount === 1 ? esSelectQb : esUpdateQb;
                        }),
                    };
                }
                if (name === 'Reservation') {
                    return {
                        create: jest.fn((v: any) => v),
                        save: jest.fn((v: any) => Promise.resolve({ ...v, id: 'res-1' })),
                    };
                }
                if (name === 'ReservationSeat') {
                    return {
                        create: jest.fn((v: any) => v),
                        save: jest.fn((v: any) => Promise.resolve(v)),
                    };
                }
                // for the update builder
                return {
                    createQueryBuilder: jest.fn().mockReturnValue({
                        update: jest.fn().mockReturnThis(),
                        set: jest.fn().mockReturnThis(),
                        where: jest.fn().mockReturnThis(),
                        execute: jest.fn().mockResolvedValue(undefined),
                    }),
                };
            });

            mockDataSource.transaction.mockImplementation((cb: any) => cb(mockManager));

            const result = await service.create(userId, dupeDto as any);
            expect(result.id).toBe('res-1');
            // Only 1 Redis lock call for deduplicated seats
            expect(redisMock.set).toHaveBeenCalledTimes(1);
        });
    });

    describe('findOne', () => {
        it('should throw NotFoundException if reservation is not found', async () => {
            const mockQb = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue(null),
            };
            mockReservationRepo.createQueryBuilder.mockReturnValue(mockQb);

            await expect(service.findOne('missing', 'user-1')).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('cancel', () => {
        it('should throw BadRequestException if reservation is not PENDING', async () => {
            const mockQb = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue({
                    id: 'res-1',
                    userId: 'user-1',
                    status: ReservationStatus.CONFIRMED,
                    reservationSeats: [],
                }),
            };
            mockReservationRepo.createQueryBuilder.mockReturnValue(mockQb);

            await expect(service.cancel('res-1', 'user-1')).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should cancel PENDING reservation and revert seats', async () => {
            const mockQb = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getOne: jest.fn().mockResolvedValue({
                    id: 'res-1',
                    userId: 'user-1',
                    status: ReservationStatus.PENDING,
                    reservationSeats: [
                        { eventSeatId: 'es-1' },
                        { eventSeatId: 'es-2' },
                    ],
                }),
            };
            mockReservationRepo.createQueryBuilder.mockReturnValue(mockQb);

            const updateQb = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue(undefined),
            };
            mockDataSource.transaction.mockImplementation(async (cb: any) => {
                const manager = {
                    getRepository: jest.fn().mockImplementation((entity: any) => {
                        if (entity.name === 'EventSeat') {
                            return { createQueryBuilder: jest.fn().mockReturnValue(updateQb) };
                        }
                        return {
                            save: jest.fn((v: any) => Promise.resolve(v)),
                        };
                    }),
                };
                return cb(manager);
            });

            const result = await service.cancel('res-1', 'user-1');
            expect(result.status).toBe(ReservationStatus.CANCELLED);
            expect(redisMock.del).toHaveBeenCalled();
        });
    });

    describe('confirmReservation', () => {
        it('should throw if reservation is not PENDING', async () => {
            mockDataSource.transaction.mockImplementation(async (cb: any) => {
                const manager = {
                    getRepository: jest.fn().mockReturnValue({
                        findOne: jest.fn().mockResolvedValue({
                            id: 'res-1',
                            status: ReservationStatus.EXPIRED,
                            reservationSeats: [],
                        }),
                    }),
                };
                return cb(manager);
            });

            await expect(service.confirmReservation('res-1')).rejects.toThrow(
                BadRequestException,
            );
        });

        it('should confirm reservation and mark seats as SOLD', async () => {
            const updateQb = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue(undefined),
            };
            const savedReservation = {
                id: 'res-1',
                status: ReservationStatus.CONFIRMED,
                reservationSeats: [{ eventSeatId: 'es-1' }],
            };
            mockDataSource.transaction.mockImplementation(async (cb: any) => {
                const manager = {
                    getRepository: jest.fn().mockImplementation((entity: any) => {
                        if (entity.name === 'EventSeat') {
                            return {
                                createQueryBuilder: jest.fn().mockReturnValue(updateQb),
                            };
                        }
                        return {
                            findOne: jest.fn().mockResolvedValue({
                                id: 'res-1',
                                status: ReservationStatus.PENDING,
                                reservationSeats: [{ eventSeatId: 'es-1' }],
                            }),
                            save: jest.fn((v: any) => {
                                v.status = ReservationStatus.CONFIRMED;
                                return Promise.resolve(v);
                            }),
                        };
                    }),
                };
                return cb(manager);
            });

            const result = await service.confirmReservation('res-1');
            expect(result.status).toBe(ReservationStatus.CONFIRMED);
            expect(redisMock.del).toHaveBeenCalled();
        });
    });

    describe('expireOverdueReservations', () => {
        it('should expire overdue PENDING reservations and revert seats', async () => {
            const overdueQb = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([
                    {
                        id: 'res-1',
                        status: ReservationStatus.PENDING,
                        reservationSeats: [{ eventSeatId: 'es-1' }],
                    },
                    {
                        id: 'res-2',
                        status: ReservationStatus.PENDING,
                        reservationSeats: [{ eventSeatId: 'es-2' }],
                    },
                ]),
            };
            mockReservationRepo.createQueryBuilder.mockReturnValue(overdueQb);

            const updateQb = {
                update: jest.fn().mockReturnThis(),
                set: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                execute: jest.fn().mockResolvedValue(undefined),
            };
            mockDataSource.transaction.mockImplementation(async (cb: any) => {
                const manager = {
                    getRepository: jest.fn().mockImplementation((entity: any) => {
                        if (entity.name === 'EventSeat') {
                            return {
                                createQueryBuilder: jest.fn().mockReturnValue(updateQb),
                            };
                        }
                        return {
                            save: jest.fn((v: any) => {
                                v.status = ReservationStatus.EXPIRED;
                                return Promise.resolve(v);
                            }),
                        };
                    }),
                };
                return cb(manager);
            });

            const expired = await service.expireOverdueReservations();
            expect(expired).toBe(2);
            expect(redisMock.del).toHaveBeenCalledTimes(2);
        });

        it('should return 0 when no overdue reservations exist', async () => {
            const overdueQb = {
                leftJoinAndSelect: jest.fn().mockReturnThis(),
                where: jest.fn().mockReturnThis(),
                andWhere: jest.fn().mockReturnThis(),
                getMany: jest.fn().mockResolvedValue([]),
            };
            mockReservationRepo.createQueryBuilder.mockReturnValue(overdueQb);

            const expired = await service.expireOverdueReservations();
            expect(expired).toBe(0);
        });
    });
});

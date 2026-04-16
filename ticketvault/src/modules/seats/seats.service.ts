import {
    Injectable,
    NotFoundException,
    ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Seat } from './entities/seat.entity';
import { VenuesService } from '../venues/venues.service';
import { CreateSeatDto } from './dto/create-seat.dto';
import { BulkCreateSeatsDto } from './dto/bulk-create-seats.dto';
import { UpdateSeatDto } from './dto/update-seat.dto';
import { QuerySeatsDto } from './dto/query-seats.dto';
import { PaginatedResult, paginate } from '../../common/interfaces/paginated-result.interface';

@Injectable()
export class SeatsService {
    constructor(
        @InjectRepository(Seat)
        private readonly seatRepo: Repository<Seat>,
        private readonly venuesService: VenuesService,
    ) { }

    async create(dto: CreateSeatDto): Promise<Seat> {
        // Validate venue exists
        await this.venuesService.findOne(dto.venueId);

        const existing = await this.seatRepo.findOne({
            where: {
                venueId: dto.venueId,
                section: dto.section,
                row: dto.row,
                number: dto.number,
            },
        });
        if (existing) {
            throw new ConflictException(
                `Seat ${dto.section}-${dto.row}-${dto.number} already exists in this venue`,
            );
        }

        const seat = this.seatRepo.create(dto);
        return this.seatRepo.save(seat);
    }

    async bulkCreate(dto: BulkCreateSeatsDto): Promise<{ created: number }> {
        // Validate venue exists
        await this.venuesService.findOne(dto.venueId);

        const entities = dto.seats.map((s) =>
            this.seatRepo.create({
                venueId: dto.venueId,
                section: s.section,
                row: s.row,
                number: s.number,
                tier: s.tier,
                basePrice: s.basePrice,
            }),
        );

        // Insert with conflict handling — skip duplicates
        const result = await this.seatRepo
            .createQueryBuilder()
            .insert()
            .into(Seat)
            .values(entities)
            .orIgnore() // skip rows that violate the unique constraint
            .execute();

        return { created: result.identifiers.length };
    }

    async findAllByVenue(venueId: string): Promise<Seat[]> {
        await this.venuesService.findOne(venueId);
        return this.seatRepo.find({
            where: { venueId, isActive: true },
            order: { section: 'ASC', row: 'ASC', number: 'ASC' },
        });
    }

    async findAll(query: QuerySeatsDto): Promise<PaginatedResult<Seat>> {
        const { page, limit, venueId, tier } = query;
        const qb = this.seatRepo.createQueryBuilder('seat');

        qb.andWhere('seat.isActive = true');

        if (venueId) {
            qb.andWhere('seat.venueId = :venueId', { venueId });
        }

        if (tier) {
            qb.andWhere('seat.tier = :tier', { tier });
        }

        qb.orderBy('seat.section', 'ASC')
            .addOrderBy('seat.row', 'ASC')
            .addOrderBy('seat.number', 'ASC');

        qb.skip((page - 1) * limit).take(limit);

        const [data, total] = await qb.getManyAndCount();
        return paginate(data, total, page, limit);
    }

    async findOne(id: string): Promise<Seat> {
        const seat = await this.seatRepo.findOne({ where: { id } });
        if (!seat) {
            throw new NotFoundException('Seat not found');
        }
        return seat;
    }

    async update(id: string, dto: UpdateSeatDto): Promise<Seat> {
        const seat = await this.findOne(id);
        Object.assign(seat, dto);
        return this.seatRepo.save(seat);
    }

    /** Used by Events module when generating EventSeat records */
    async findActiveByVenue(venueId: string): Promise<Seat[]> {
        return this.seatRepo.find({
            where: { venueId, isActive: true },
        });
    }
}

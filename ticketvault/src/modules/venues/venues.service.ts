import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { Venue } from './entities/venue.entity';
import { CreateVenueDto } from './dto/create-venue.dto';
import { UpdateVenueDto } from './dto/update-venue.dto';
import { QueryVenuesDto } from './dto/query-venues.dto';
import { PaginatedResult, paginate } from '../../common/interfaces/paginated-result.interface';

@Injectable()
export class VenuesService {
    constructor(
        @InjectRepository(Venue)
        private readonly venueRepo: Repository<Venue>,
    ) { }

    async create(dto: CreateVenueDto): Promise<Venue> {
        const venue = this.venueRepo.create(dto);
        return this.venueRepo.save(venue);
    }

    async findAll(query: QueryVenuesDto): Promise<PaginatedResult<Venue>> {
        const { page, limit, search, city, country } = query;
        const qb = this.venueRepo.createQueryBuilder('venue');

        // Public listings only show active venues
        qb.andWhere('venue.isActive = true');

        if (search) {
            qb.andWhere(
                '(venue.name ILIKE :search OR venue.city ILIKE :search)',
                { search: `%${search}%` },
            );
        }

        if (city) {
            qb.andWhere('venue.city ILIKE :city', { city: `%${city}%` });
        }

        if (country) {
            qb.andWhere('venue.country ILIKE :country', { country: `%${country}%` });
        }

        qb.orderBy('venue.name', 'ASC');
        qb.skip((page - 1) * limit).take(limit);

        const [data, total] = await qb.getManyAndCount();
        return paginate(data, total, page, limit);
    }

    async findOne(id: string): Promise<Venue> {
        const venue = await this.venueRepo.findOne({ where: { id } });
        if (!venue) {
            throw new NotFoundException('Venue not found');
        }
        return venue;
    }

    async update(id: string, dto: UpdateVenueDto): Promise<Venue> {
        const venue = await this.findOne(id);
        Object.assign(venue, dto);
        return this.venueRepo.save(venue);
    }
}

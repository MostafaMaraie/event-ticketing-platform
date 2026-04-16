import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { SeatsService } from './seats.service';
import { SeatsController } from './seats.controller';
import { Seat } from './entities/seat.entity';
import { VenuesModule } from '../venues/venues.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([Seat]),
        VenuesModule, // for venue existence validation in SeatsService
    ],
    controllers: [SeatsController],
    providers: [SeatsService],
    exports: [SeatsService],
})
export class SeatsModule { }

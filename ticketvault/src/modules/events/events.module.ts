import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { Event } from './entities/event.entity';
import { EventSeat } from './entities/event-seat.entity';
import { VenuesModule } from '../venues/venues.module';
import { SeatsModule } from '../seats/seats.module';

@Module({
    imports: [
        TypeOrmModule.forFeature([Event, EventSeat]),
        VenuesModule,
        SeatsModule,
    ],
    controllers: [EventsController],
    providers: [EventsService],
    exports: [EventsService],
})
export class EventsModule { }

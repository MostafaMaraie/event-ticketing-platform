import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { ReservationsService } from './reservations.service';
import { ReservationsController } from './reservations.controller';
import { Reservation } from './entities/reservation.entity';
import { ReservationSeat } from './entities/reservation-seat.entity';
import { EventSeat } from '../events/entities/event-seat.entity';
import { Event } from '../events/entities/event.entity';

@Module({
    imports: [
        TypeOrmModule.forFeature([Reservation, ReservationSeat, EventSeat, Event]),
    ],
    controllers: [ReservationsController],
    providers: [ReservationsService],
    exports: [ReservationsService],
})
export class ReservationsModule { }

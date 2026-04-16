import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { WaitlistService } from './waitlist.service';
import { WaitlistController } from './waitlist.controller';
import { WaitlistEntry } from './entities/waitlist-entry.entity';
import { EventSeat } from '../events/entities/event-seat.entity';

@Module({
    imports: [TypeOrmModule.forFeature([WaitlistEntry, EventSeat])],
    controllers: [WaitlistController],
    providers: [WaitlistService],
    exports: [WaitlistService],
})
export class WaitlistModule { }

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { RefundsService } from './refunds.service';
import { RefundsController } from './refunds.controller';
import { Refund } from './entities/refund.entity';
import { Ticket } from '../tickets/entities/ticket.entity';
import { Payment } from '../payments/entities/payment.entity';
import { EventSeat } from '../events/entities/event-seat.entity';

@Module({
    imports: [TypeOrmModule.forFeature([Refund, Ticket, Payment, EventSeat])],
    controllers: [RefundsController],
    providers: [RefundsService],
    exports: [RefundsService],
})
export class RefundsModule { }

import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { ReservationExpiryProcessor } from './processors/reservation-expiry.processor';
import { WaitlistExpiryProcessor } from './processors/waitlist-expiry.processor';
import { JobSchedulerService } from './job-scheduler.service';
import { ReservationsModule } from '../reservations/reservations.module';
import { WaitlistModule } from '../waitlist/waitlist.module';
import { RESERVATION_EXPIRY_QUEUE, WAITLIST_EXPIRY_QUEUE } from './queue-constants';

export { RESERVATION_EXPIRY_QUEUE, WAITLIST_EXPIRY_QUEUE };

@Module({
    imports: [
        // Register BullMQ with Redis connection from config
        BullModule.forRootAsync({
            imports: [ConfigModule],
            inject: [ConfigService],
            useFactory: (config: ConfigService) => ({
                connection: {
                    host: config.get<string>('redis.host', 'localhost'),
                    port: config.get<number>('redis.port', 6379),
                    password: config.get<string>('redis.password') || undefined,
                    maxRetriesPerRequest: null,
                    retryStrategy: (times: number) => (times > 3 ? null : Math.min(times * 500, 3000)),
                },
            }),
        }),

        // Register individual queues
        BullModule.registerQueue(
            { name: RESERVATION_EXPIRY_QUEUE },
            { name: WAITLIST_EXPIRY_QUEUE },
        ),

        ReservationsModule,
        WaitlistModule,
    ],
    providers: [
        ReservationExpiryProcessor,
        WaitlistExpiryProcessor,
        JobSchedulerService,
    ],
    exports: [BullModule],
})
export class JobsModule { }

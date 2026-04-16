import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

import {
    RESERVATION_EXPIRY_QUEUE,
    WAITLIST_EXPIRY_QUEUE,
} from './queue-constants';

@Injectable()
export class JobSchedulerService implements OnModuleInit {
    private readonly logger = new Logger(JobSchedulerService.name);

    constructor(
        @InjectQueue(RESERVATION_EXPIRY_QUEUE)
        private readonly reservationExpiryQueue: Queue,
        @InjectQueue(WAITLIST_EXPIRY_QUEUE)
        private readonly waitlistExpiryQueue: Queue,
    ) { }

    async onModuleInit() {
        await this.registerSchedulers();
    }

    private async registerSchedulers() {
        // Sweep expired reservations every 30 seconds
        await this.reservationExpiryQueue.upsertJobScheduler(
            'reservation-expiry-sweep',
            { every: 30_000 },
            {
                name: 'sweep',
                opts: {
                    removeOnComplete: { count: 50 },
                    removeOnFail: { count: 100 },
                },
            },
        );
        this.logger.log('Registered reservation-expiry scheduler (every 30s)');

        // Sweep expired waitlist offers every 60 seconds
        await this.waitlistExpiryQueue.upsertJobScheduler(
            'waitlist-expiry-sweep',
            { every: 60_000 },
            {
                name: 'sweep',
                opts: {
                    removeOnComplete: { count: 50 },
                    removeOnFail: { count: 100 },
                },
            },
        );
        this.logger.log('Registered waitlist-expiry scheduler (every 60s)');
    }
}

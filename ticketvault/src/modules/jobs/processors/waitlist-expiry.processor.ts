import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { WaitlistService } from '../../waitlist/waitlist.service';
import { WAITLIST_EXPIRY_QUEUE } from '../queue-constants';

@Processor(WAITLIST_EXPIRY_QUEUE)
export class WaitlistExpiryProcessor extends WorkerHost {
    private readonly logger = new Logger(WaitlistExpiryProcessor.name);

    constructor(private readonly waitlistService: WaitlistService) {
        super();
    }

    async process(_job: Job): Promise<number> {
        this.logger.debug('Running waitlist offer expiry sweep...');
        const expired = await this.waitlistService.expireStaleOffers();
        this.logger.log(`Waitlist offer expiry sweep done — expired ${expired}`);
        return expired;
    }
}

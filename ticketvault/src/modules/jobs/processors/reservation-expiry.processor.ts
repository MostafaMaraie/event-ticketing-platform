import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';

import { ReservationsService } from '../../reservations/reservations.service';
import { RESERVATION_EXPIRY_QUEUE } from '../queue-constants';

@Processor(RESERVATION_EXPIRY_QUEUE)
export class ReservationExpiryProcessor extends WorkerHost {
    private readonly logger = new Logger(ReservationExpiryProcessor.name);

    constructor(private readonly reservationsService: ReservationsService) {
        super();
    }

    async process(_job: Job): Promise<number> {
        this.logger.debug('Running reservation expiry sweep...');
        const expired = await this.reservationsService.expireOverdueReservations();
        this.logger.log(`Reservation expiry sweep done — expired ${expired}`);
        return expired;
    }
}

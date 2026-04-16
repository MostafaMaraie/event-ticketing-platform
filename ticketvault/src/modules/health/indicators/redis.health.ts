import { Injectable } from '@nestjs/common';
import {
    HealthIndicator,
    HealthIndicatorResult,
    HealthCheckError,
} from '@nestjs/terminus';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisHealthIndicator extends HealthIndicator {
    private readonly redis: Redis;

    constructor(private readonly config: ConfigService) {
        super();
        this.redis = new Redis({
            host: this.config.get('redis.host'),
            port: this.config.get('redis.port'),
            password: this.config.get('redis.password'),
            maxRetriesPerRequest: 1,
            connectTimeout: 3000,
            lazyConnect: true,
        });
        this.redis.on('error', () => { /* suppress connection errors */ });
    }

    async isHealthy(key: string): Promise<HealthIndicatorResult> {
        try {
            const result = await this.redis.ping();
            if (result !== 'PONG') {
                throw new Error(`Unexpected PING response: ${result}`);
            }
            return this.getStatus(key, true);
        } catch (error) {
            throw new HealthCheckError(
                'Redis health check failed',
                this.getStatus(key, false, { message: (error as Error).message }),
            );
        }
    }
}

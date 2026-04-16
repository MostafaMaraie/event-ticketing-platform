import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';

import appConfig from './config/app.config';
import databaseConfig from './config/database.config';
import redisConfig from './config/redis.config';
import jwtConfig from './config/jwt.config';
import mailConfig from './config/mail.config';

import { DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { VenuesModule } from './modules/venues/venues.module';
import { SeatsModule } from './modules/seats/seats.module';
import { EventsModule } from './modules/events/events.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { AuditLogModule } from './modules/audit-log/audit-log.module';
import { RefundsModule } from './modules/refunds/refunds.module';
import { WaitlistModule } from './modules/waitlist/waitlist.module';
import { PromoCodesModule } from './modules/promo-codes/promo-codes.module';
import { JobsModule } from './modules/jobs/jobs.module';
import { HealthModule } from './modules/health/health.module';

// Only load Redis-dependent modules when Redis is available
const redisEnabled = process.env.REDIS_ENABLED !== 'false';
const optionalModules = redisEnabled ? [JobsModule, HealthModule] : [];

@Module({
  imports: [
    // Config - loads .env and typed config factories
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, databaseConfig, redisConfig, jwtConfig, mailConfig],
    }),

    // Rate limiting
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100,
    }]),

    // Event bus for cross-module communication
    EventEmitterModule.forRoot(),

    // Database
    DatabaseModule,

    // Domain modules
    AuthModule,
    UsersModule,
    VenuesModule,
    SeatsModule,
    EventsModule,
    ReservationsModule,
    PaymentsModule,
    TicketsModule,
    AuditLogModule,
    RefundsModule,
    WaitlistModule,
    PromoCodesModule,
    ...optionalModules,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule { }

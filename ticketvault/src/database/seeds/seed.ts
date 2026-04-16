/**
 * Database seed script — bootstraps demo data for local development.
 *
 * Usage:  npx ts-node -r tsconfig-paths/register src/database/seeds/seed.ts
 *   or:   npm run seed
 *
 * Creates:
 *   • 1 admin user   (admin@ticketvault.com / Admin123!)
 *   • 1 regular user  (user@ticketvault.com  / User123!)
 *   • 1 venue         (Grand Arena)
 *   • 20 seats        (VIP row A × 5, PREMIUM row B × 5, STANDARD row C × 10)
 *   • 1 published event with 20 event-seats ready to book
 *   • 1 promo code    (WELCOME20 — 20 % off, global)
 *
 * The script is idempotent: it skips records that already exist
 * (checked by unique email / seat composite / promo code).
 */

import 'reflect-metadata';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';

// ── Entity imports ──────────────────────────────────────────────────
import { User } from '../../modules/users/entities/user.entity';
import { Venue } from '../../modules/venues/entities/venue.entity';
import { Seat } from '../../modules/seats/entities/seat.entity';
import { Event } from '../../modules/events/entities/event.entity';
import { EventSeat } from '../../modules/events/entities/event-seat.entity';
import { Reservation } from '../../modules/reservations/entities/reservation.entity';
import { ReservationSeat } from '../../modules/reservations/entities/reservation-seat.entity';
import { Payment } from '../../modules/payments/entities/payment.entity';
import { Ticket } from '../../modules/tickets/entities/ticket.entity';
import { Refund } from '../../modules/refunds/entities/refund.entity';
import { WaitlistEntry } from '../../modules/waitlist/entities/waitlist-entry.entity';
import { PromoCode } from '../../modules/promo-codes/entities/promo-code.entity';
import { AuditLog } from '../../modules/audit-log/entities/audit-log.entity';
import { RefreshToken } from '../../modules/auth/entities/refresh-token.entity';

import {
    UserRole,
    EventStatus,
    EventCategory,
    EventSeatStatus,
    SeatTier,
    DiscountType,
} from '../../common/enums';

// ── Load .env ───────────────────────────────────────────────────────
dotenv.config();

const ALL_ENTITIES = [
    User,
    Venue,
    Seat,
    Event,
    EventSeat,
    Reservation,
    ReservationSeat,
    Payment,
    Ticket,
    Refund,
    WaitlistEntry,
    PromoCode,
    AuditLog,
    RefreshToken,
];

async function seed() {
    const ds = new DataSource({
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT ?? '5432', 10),
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_NAME || 'ticketvault',
        entities: ALL_ENTITIES,
        synchronize: true, // ensure tables exist
    });

    await ds.initialize();
    console.log('📦 Connected to database');

    const userRepo = ds.getRepository(User);
    const venueRepo = ds.getRepository(Venue);
    const seatRepo = ds.getRepository(Seat);
    const eventRepo = ds.getRepository(Event);
    const eventSeatRepo = ds.getRepository(EventSeat);
    const promoRepo = ds.getRepository(PromoCode);

    // ── 1. Admin user ───────────────────────────────────────────────
    let admin = await userRepo.findOne({
        where: { email: 'admin@ticketvault.com' },
    });
    if (!admin) {
        const hash = await bcrypt.hash('Admin123!', 12);
        admin = userRepo.create({
            email: 'admin@ticketvault.com',
            passwordHash: hash,
            firstName: 'Platform',
            lastName: 'Admin',
            role: UserRole.SUPER_ADMIN,
            isVerified: true,
            isActive: true,
        });
        admin = await userRepo.save(admin);
        console.log('✅ Admin user created');
    } else {
        console.log('⏩ Admin user already exists');
    }

    // ── 2. Regular user ─────────────────────────────────────────────
    let regularUser = await userRepo.findOne({
        where: { email: 'user@ticketvault.com' },
    });
    if (!regularUser) {
        const hash = await bcrypt.hash('User123!', 12);
        regularUser = userRepo.create({
            email: 'user@ticketvault.com',
            passwordHash: hash,
            firstName: 'Jane',
            lastName: 'Doe',
            role: UserRole.USER,
            isVerified: true,
            isActive: true,
        });
        regularUser = await userRepo.save(regularUser);
        console.log('✅ Regular user created');
    } else {
        console.log('⏩ Regular user already exists');
    }

    // ── 3. Venue ────────────────────────────────────────────────────
    let venue = await venueRepo.findOne({ where: { name: 'Grand Arena' } });
    if (!venue) {
        venue = venueRepo.create({
            name: 'Grand Arena',
            description:
                'A premier multi-purpose arena in the heart of downtown, hosting concerts, sports events, and conferences.',
            address: '100 Main Street',
            city: 'Montreal',
            country: 'Canada',
            totalCapacity: 20,
            isActive: true,
        });
        venue = await venueRepo.save(venue);
        console.log('✅ Venue created');
    } else {
        console.log('⏩ Venue already exists');
    }

    // ── 4. Seats ────────────────────────────────────────────────────
    const seatDefinitions: {
        section: string;
        row: string;
        number: number;
        tier: SeatTier;
        basePrice: number;
    }[] = [];

    // VIP — row A, seats 1-5
    for (let i = 1; i <= 5; i++) {
        seatDefinitions.push({
            section: 'Floor',
            row: 'A',
            number: i,
            tier: SeatTier.VIP,
            basePrice: 250.0,
        });
    }
    // PREMIUM — row B, seats 1-5
    for (let i = 1; i <= 5; i++) {
        seatDefinitions.push({
            section: 'Floor',
            row: 'B',
            number: i,
            tier: SeatTier.PREMIUM,
            basePrice: 150.0,
        });
    }
    // STANDARD — row C, seats 1-10
    for (let i = 1; i <= 10; i++) {
        seatDefinitions.push({
            section: 'Balcony',
            row: 'C',
            number: i,
            tier: SeatTier.STANDARD,
            basePrice: 75.0,
        });
    }

    let seatsCreated = 0;
    const allSeats: Seat[] = [];
    for (const def of seatDefinitions) {
        let seat = await seatRepo.findOne({
            where: {
                venueId: venue.id,
                section: def.section,
                row: def.row,
                number: def.number,
            },
        });
        if (!seat) {
            seat = seatRepo.create({ ...def, venueId: venue.id });
            seat = await seatRepo.save(seat);
            seatsCreated++;
        }
        allSeats.push(seat);
    }
    console.log(
        seatsCreated > 0
            ? `✅ ${seatsCreated} seats created`
            : '⏩ Seats already exist',
    );

    // ── 5. Event ────────────────────────────────────────────────────
    const eventTitle = 'Summer Music Festival 2026';
    let event = await eventRepo.findOne({ where: { title: eventTitle } });
    if (!event) {
        const startDate = new Date('2026-07-15T19:00:00Z');
        const endDate = new Date('2026-07-15T23:00:00Z');

        event = eventRepo.create({
            title: eventTitle,
            description:
                'An electrifying night of live music featuring top international artists. General admission and reserved seating available.',
            category: EventCategory.CONCERT,
            venueId: venue.id,
            startDate,
            endDate,
            status: EventStatus.DRAFT, // will publish below after creating event seats
        });
        event = await eventRepo.save(event);
        console.log('✅ Event created (DRAFT)');
    } else {
        console.log('⏩ Event already exists');
    }

    // ── 6. Event seats (generated on publish) ───────────────────────
    const existingEventSeats = await eventSeatRepo.count({
        where: { eventId: event.id },
    });
    if (existingEventSeats === 0) {
        const eventSeats = allSeats.map((seat) =>
            eventSeatRepo.create({
                eventId: event.id,
                seatId: seat.id,
                section: seat.section,
                row: seat.row,
                number: seat.number,
                tier: seat.tier,
                price: seat.basePrice,
                status: EventSeatStatus.AVAILABLE,
                reservationId: null,
            }),
        );

        await eventSeatRepo.save(eventSeats);
        console.log(`✅ ${eventSeats.length} event seats created`);

        // Transition event to PUBLISHED
        event.status = EventStatus.PUBLISHED;
        await eventRepo.save(event);
        console.log('✅ Event published');
    } else {
        console.log('⏩ Event seats already exist');
    }

    // ── 7. Promo code ───────────────────────────────────────────────
    let promo = await promoRepo.findOne({ where: { code: 'WELCOME20' } });
    if (!promo) {
        promo = promoRepo.create({
            code: 'WELCOME20',
            discountType: DiscountType.PERCENTAGE,
            discountValue: 20,
            eventId: null, // global
            maxUses: 100,
            currentUses: 0,
            isActive: true,
            validFrom: new Date('2026-01-01T00:00:00Z'),
            validUntil: new Date('2026-12-31T23:59:59Z'),
        });
        await promoRepo.save(promo);
        console.log('✅ Promo code WELCOME20 created');
    } else {
        console.log('⏩ Promo code already exists');
    }

    // ── Done ────────────────────────────────────────────────────────
    console.log('\n🎉 Seed complete!\n');
    console.log('Demo credentials:');
    console.log('  Admin:  admin@ticketvault.com / Admin123!');
    console.log('  User:   user@ticketvault.com  / User123!\n');
    console.log(`Venue:  ${venue.name} (${allSeats.length} seats)`);
    console.log(`Event:  ${event.title} — ${event.status}`);
    console.log('Promo:  WELCOME20 (20% off)\n');

    await ds.destroy();
}

seed().catch((err) => {
    console.error('❌ Seed failed:', err);
    process.exit(1);
});

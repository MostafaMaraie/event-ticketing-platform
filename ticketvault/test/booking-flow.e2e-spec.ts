import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { DataSource } from 'typeorm';

import { AppModule } from '../src/app.module';

/**
 * TicketVault — Full Booking Flow E2E Tests
 *
 * Requires a running PostgreSQL (ticketvault_test) and Redis on default ports.
 * Set NODE_ENV=test and DB_NAME=ticketvault_test before running.
 *
 * Flow tested:
 *   Register → Verify → Login → Create Venue → Create Seats →
 *   Create Event → Publish → Reserve → Pay → Ticket issued →
 *   Refund → Waitlist → Promo Codes
 */
describe('TicketVault E2E — Full Booking Flow', () => {
    let app: INestApplication<App>;
    let dataSource: DataSource;

    // Shared state across tests
    const state: Record<string, string> = {};

    beforeAll(async () => {
        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [AppModule],
        }).compile();

        app = moduleFixture.createNestApplication();

        // Mirror main.ts setup
        app.setGlobalPrefix('api/v1');
        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                forbidNonWhitelisted: true,
                transform: true,
                transformOptions: { enableImplicitConversion: true },
            }),
        );

        await app.init();
        dataSource = app.get(DataSource);
    }, 30_000);

    afterAll(async () => {
        // Clean up all tables
        if (dataSource?.isInitialized) {
            const entities = dataSource.entityMetadatas;
            for (const entity of entities) {
                const repo = dataSource.getRepository(entity.name);
                await repo.query(
                    `TRUNCATE TABLE "${entity.tableName}" CASCADE`,
                );
            }
        }
        await app?.close();
    }, 15_000);

    // ─── Helpers ──────────────────────────────────────────────────────

    const api = () => request(app.getHttpServer());

    async function registerAndLogin(
        email: string,
        password: string,
        firstName: string,
        lastName: string,
    ): Promise<string> {
        await api()
            .post('/api/v1/auth/register')
            .send({ email, password, firstName, lastName })
            .expect(201);

        // Directly verify the user in DB (skip email flow)
        await dataSource.query(
            `UPDATE users SET is_verified = true WHERE email = $1`,
            [email],
        );

        const loginRes = await api()
            .post('/api/v1/auth/login')
            .send({ email, password })
            .expect(200);

        return loginRes.body.accessToken;
    }

    async function makeAdmin(email: string): Promise<void> {
        await dataSource.query(
            `UPDATE users SET role = 'ADMIN' WHERE email = $1`,
            [email],
        );
    }

    // ─── Auth ─────────────────────────────────────────────────────────

    describe('Auth', () => {
        it('should register a new user', async () => {
            const res = await api()
                .post('/api/v1/auth/register')
                .send({
                    email: 'testuser@example.com',
                    password: 'StrongP@ss1',
                    firstName: 'Test',
                    lastName: 'User',
                })
                .expect(201);

            expect(res.body.message).toContain('Registration successful');
        });

        it('should reject duplicate registration', async () => {
            await api()
                .post('/api/v1/auth/register')
                .send({
                    email: 'testuser@example.com',
                    password: 'StrongP@ss1',
                    firstName: 'Test',
                    lastName: 'User',
                })
                .expect(409);
        });

        it('should reject login for unverified user', async () => {
            await api()
                .post('/api/v1/auth/login')
                .send({ email: 'testuser@example.com', password: 'StrongP@ss1' })
                .expect(403);
        });

        it('should login after email verification', async () => {
            // Verify user directly in DB
            await dataSource.query(
                `UPDATE users SET is_verified = true WHERE email = $1`,
                ['testuser@example.com'],
            );

            const res = await api()
                .post('/api/v1/auth/login')
                .send({ email: 'testuser@example.com', password: 'StrongP@ss1' })
                .expect(200);

            expect(res.body.accessToken).toBeDefined();
            expect(res.body.refreshToken).toBeDefined();

            state.userToken = res.body.accessToken;
            state.refreshToken = res.body.refreshToken;
        });

        it('should get current user profile', async () => {
            const res = await api()
                .get('/api/v1/auth/me')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.email).toBe('testuser@example.com');
            state.userId = res.body.id;
        });

        it('should refresh tokens', async () => {
            const res = await api()
                .post('/api/v1/auth/refresh')
                .send({ refreshToken: state.refreshToken })
                .expect(200);

            expect(res.body.accessToken).toBeDefined();
            state.userToken = res.body.accessToken;
            state.refreshToken = res.body.refreshToken;
        });
    });

    // ─── Setup admin ──────────────────────────────────────────────────

    describe('Admin Setup', () => {
        it('should create and login an admin user', async () => {
            state.adminToken = await registerAndLogin(
                'admin@example.com',
                'AdminP@ss1',
                'Admin',
                'User',
            );
            await makeAdmin('admin@example.com');

            // Re-login to get token with updated role
            const res = await api()
                .post('/api/v1/auth/login')
                .send({ email: 'admin@example.com', password: 'AdminP@ss1' })
                .expect(200);

            state.adminToken = res.body.accessToken;
        });
    });

    // ─── Venues ───────────────────────────────────────────────────────

    describe('Venues', () => {
        it('should create a venue (admin)', async () => {
            const res = await api()
                .post('/api/v1/venues')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({
                    name: 'Test Arena',
                    address: '123 Main St',
                    city: 'Montreal',
                    country: 'Canada',
                    totalCapacity: 1000,
                })
                .expect(201);

            expect(res.body.id).toBeDefined();
            state.venueId = res.body.id;
        });

        it('should reject venue creation for regular user', async () => {
            await api()
                .post('/api/v1/venues')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({
                    name: 'User Venue',
                    address: '456 Elm St',
                    city: 'Toronto',
                    country: 'Canada',
                    totalCapacity: 500,
                })
                .expect(403);
        });
    });

    // ─── Seats ────────────────────────────────────────────────────────

    describe('Seats', () => {
        it('should create seats for the venue (admin)', async () => {
            // Create 2 seats
            const res1 = await api()
                .post('/api/v1/seats')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({
                    venueId: state.venueId,
                    section: 'A',
                    row: '1',
                    number: 1,
                    tier: 'VIP',
                    basePrice: 150.0,
                })
                .expect(201);

            state.seat1Id = res1.body.id;

            const res2 = await api()
                .post('/api/v1/seats')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({
                    venueId: state.venueId,
                    section: 'A',
                    row: '1',
                    number: 2,
                    tier: 'VIP',
                    basePrice: 150.0,
                })
                .expect(201);

            state.seat2Id = res2.body.id;
        });
    });

    // ─── Events ───────────────────────────────────────────────────────

    describe('Events', () => {
        it('should create an event in DRAFT status (admin)', async () => {
            const res = await api()
                .post('/api/v1/events')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({
                    title: 'Test Concert',
                    description: 'A great concert',
                    category: 'CONCERT',
                    venueId: state.venueId,
                    startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
                    endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000).toISOString(),
                })
                .expect(201);

            expect(res.body.status).toBe('DRAFT');
            state.eventId = res.body.id;
        });

        it('should publish the event → generates EventSeats (admin)', async () => {
            const res = await api()
                .patch(`/api/v1/events/${state.eventId}`)
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({ status: 'PUBLISHED' })
                .expect(200);

            expect(res.body.status).toBe('PUBLISHED');
        });

        it('should list available seats for the event', async () => {
            const res = await api()
                .get(`/api/v1/events/${state.eventId}/seats`)
                .expect(200);

            expect(res.body.length).toBe(2);
            // Store EventSeat IDs (not venue Seat IDs)
            state.eventSeat1Id = res.body[0].id;
            state.eventSeat2Id = res.body[1].id;
        });
    });

    // ─── Reservations ─────────────────────────────────────────────────

    describe('Reservations', () => {
        it('should create a reservation for 1 seat', async () => {
            const res = await api()
                .post('/api/v1/reservations')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({
                    eventId: state.eventId,
                    eventSeatIds: [state.eventSeat1Id],
                })
                .expect(201);

            expect(res.body.status).toBe('PENDING');
            state.reservationId = res.body.id;
        });

        it('should prevent double-booking the same seat', async () => {
            // Register a second user
            state.user2Token = await registerAndLogin(
                'user2@example.com',
                'StrongP@ss2',
                'User',
                'Two',
            );

            await api()
                .post('/api/v1/reservations')
                .set('Authorization', `Bearer ${state.user2Token}`)
                .send({
                    eventId: state.eventId,
                    eventSeatIds: [state.eventSeat1Id],
                })
                .expect(409);
        });

        it('should list my reservations', async () => {
            const res = await api()
                .get('/api/v1/reservations')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.data.length).toBeGreaterThanOrEqual(1);
        });
    });

    // ─── Payments ─────────────────────────────────────────────────────

    describe('Payments', () => {
        it('should pay for the reservation', async () => {
            const res = await api()
                .post('/api/v1/payments')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({
                    reservationId: state.reservationId,
                    idempotencyKey: `idem-${Date.now()}`,
                })
                .expect(201);

            expect(res.body.status).toBe('COMPLETED');
            state.paymentId = res.body.id;
        });

        it('should list my payments', async () => {
            const res = await api()
                .get('/api/v1/payments')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.length).toBeGreaterThanOrEqual(1);
        });
    });

    // ─── Tickets ──────────────────────────────────────────────────────

    describe('Tickets', () => {
        it('should have auto-generated a ticket after payment', async () => {
            // Small wait for event-driven generation
            await new Promise((r) => setTimeout(r, 500));

            const res = await api()
                .get('/api/v1/tickets')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.length).toBeGreaterThanOrEqual(1);
            state.ticketId = res.body[0].id;
            expect(res.body[0].status).toBe('ACTIVE');
        });

        it('should get ticket details', async () => {
            const res = await api()
                .get(`/api/v1/tickets/${state.ticketId}`)
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.ticketNumber).toBeDefined();
            expect(res.body.qrPayload).toBeDefined();
        });
    });

    // ─── Promo Codes ──────────────────────────────────────────────────

    describe('Promo Codes', () => {
        it('should create a promo code (admin)', async () => {
            const res = await api()
                .post('/api/v1/promo-codes')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({
                    code: 'SUMMER25',
                    discountType: 'PERCENTAGE',
                    discountValue: 25,
                    maxUses: 100,
                    isActive: true,
                })
                .expect(201);

            expect(res.body.code).toBe('SUMMER25');
            state.promoCodeId = res.body.id;
        });

        it('should list promo codes (admin)', async () => {
            const res = await api()
                .get('/api/v1/promo-codes')
                .set('Authorization', `Bearer ${state.adminToken}`)
                .expect(200);

            expect(res.body.length).toBeGreaterThanOrEqual(1);
        });

        it('should reject promo code creation for regular user', async () => {
            await api()
                .post('/api/v1/promo-codes')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({
                    code: 'USERCODE',
                    discountType: 'FIXED',
                    discountValue: 10,
                })
                .expect(403);
        });
    });

    // ─── Refunds ──────────────────────────────────────────────────────

    describe('Refunds', () => {
        it('should request a refund for a ticket', async () => {
            const res = await api()
                .post('/api/v1/refunds')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({
                    ticketId: state.ticketId,
                    reason: 'Schedule conflict',
                })
                .expect(201);

            expect(res.body.status).toBe('REQUESTED');
            state.refundId = res.body.id;
        });

        it('should prevent duplicate refund request', async () => {
            await api()
                .post('/api/v1/refunds')
                .set('Authorization', `Bearer ${state.userToken}`)
                .send({ ticketId: state.ticketId })
                .expect(409);
        });

        it('should list my refunds', async () => {
            const res = await api()
                .get('/api/v1/refunds')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.data.length).toBe(1);
        });

        it('should approve the refund (admin)', async () => {
            const res = await api()
                .patch(`/api/v1/refunds/${state.refundId}/process`)
                .set('Authorization', `Bearer ${state.adminToken}`)
                .send({ decision: 'APPROVE', adminNote: 'Approved per policy' })
                .expect(200);

            expect(res.body.status).toBe('PROCESSED');
        });

        it('should verify ticket status is REFUNDED', async () => {
            const res = await api()
                .get(`/api/v1/tickets/${state.ticketId}`)
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(200);

            expect(res.body.status).toBe('REFUNDED');
        });
    });

    // ─── Waitlist ─────────────────────────────────────────────────────

    describe('Waitlist', () => {
        it('should join the waitlist', async () => {
            const res = await api()
                .post('/api/v1/waitlist')
                .set('Authorization', `Bearer ${state.user2Token}`)
                .send({
                    eventId: state.eventId,
                    tier: 'VIP',
                    quantity: 1,
                })
                .expect(201);

            expect(res.body.status).toBe('WAITING');
            state.waitlistEntryId = res.body.id;
        });

        it('should prevent duplicate waitlist entry for same event+tier', async () => {
            await api()
                .post('/api/v1/waitlist')
                .set('Authorization', `Bearer ${state.user2Token}`)
                .send({
                    eventId: state.eventId,
                    tier: 'VIP',
                    quantity: 1,
                })
                .expect(409);
        });

        it('should list my waitlist entries', async () => {
            const res = await api()
                .get('/api/v1/waitlist')
                .set('Authorization', `Bearer ${state.user2Token}`)
                .expect(200);

            expect(res.body.data.length).toBeGreaterThanOrEqual(1);
        });

        it('should leave the waitlist', async () => {
            const res = await api()
                .delete(`/api/v1/waitlist/${state.waitlistEntryId}`)
                .set('Authorization', `Bearer ${state.user2Token}`)
                .expect(200);

            expect(res.body.status).toBe('CANCELLED');
        });
    });

    // ─── Validation guards ────────────────────────────────────────────

    describe('Validation & Auth Guards', () => {
        it('should reject unauthenticated request', async () => {
            await api().get('/api/v1/tickets').expect(401);
        });

        it('should reject malformed UUID params', async () => {
            await api()
                .get('/api/v1/tickets/not-a-uuid')
                .set('Authorization', `Bearer ${state.userToken}`)
                .expect(400);
        });

        it('should reject invalid body with forbidden fields', async () => {
            await api()
                .post('/api/v1/auth/register')
                .send({
                    email: 'hack@test.com',
                    password: 'StrongP@ss1',
                    firstName: 'A',
                    lastName: 'B',
                    role: 'ADMIN', // forbidden
                })
                .expect(400);
        });
    });
});

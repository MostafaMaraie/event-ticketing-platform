# Phase 1: Planning — Event Ticketing Platform

---

## 1. Project Title

**TicketVault — A Distributed Event Ticketing Platform with Real-Time Seat Reservation**

---

## 2. CV / Portfolio Summary

> Designed and built a production-grade event ticketing platform backend using NestJS, PostgreSQL, Redis, and BullMQ. The system supports real-time seat reservation with distributed locking to prevent double-selling, JWT-based authentication with refresh token rotation, role-based access control, Stripe-style payment integration with webhook handling, automated refund processing, waitlist management, and background job orchestration for emails, ticket PDF generation, and reservation cleanup. The architecture follows clean modular design with full DTO validation, rate limiting, audit logging, and concurrency-safe booking—handling up to 1,000 concurrent seat reservations without conflicts. Dockerized with CI/CD-ready configuration, full Swagger API documentation, and comprehensive test coverage (unit, integration, and e2e).

---

## 3. Full Feature List

### 3.1 Core Features

| # | Feature | Complexity |
|---|---------|------------|
| C1 | User registration with email verification | Medium |
| C2 | Login with JWT access + refresh token rotation | Medium |
| C3 | Password reset via email token | Medium |
| C4 | Role-based access control (USER, ADMIN, SUPER_ADMIN) | Medium |
| C5 | Event CRUD (admin) | Low |
| C6 | Venue and seat map management (admin) | Medium |
| C7 | Browse and search events with pagination, filtering, sorting | Medium |
| C8 | View venue seat layout with availability | Medium |
| C9 | Temporary seat reservation with TTL-based locking | High |
| C10 | Concurrency-safe ticket purchase (pessimistic locking) | High |
| C11 | Payment processing with webhook confirmation | High |
| C12 | Ticket issuance and confirmation email | Medium |
| C13 | Booking history for users | Low |
| C14 | Refund request and processing | Medium |
| C15 | Waitlist for sold-out events | Medium |
| C16 | Admin dashboard analytics | Medium |

### 3.2 Advanced Features

| # | Feature | Complexity |
|---|---------|------------|
| A1 | Distributed seat locking via Redis (prevents double-sell) | High |
| A2 | Reservation expiration via BullMQ delayed jobs | High |
| A3 | Refresh token rotation with token family detection (reuse = revoke all) | High |
| A4 | Promo code / discount system | Medium |
| A5 | Rate limiting per endpoint (throttle) | Medium |
| A6 | Audit trail logging (who did what, when) | Medium |
| A7 | Background job queue: emails, PDF tickets, cleanup, webhooks | High |
| A8 | Redis caching for event listings and venue maps | Medium |
| A9 | Idempotent payment processing (idempotency keys) | High |
| A10 | Waitlist auto-promotion when seats free up via refunds | High |
| A11 | Swagger/OpenAPI documentation for all endpoints | Low |
| A12 | Dockerized multi-service setup (app + db + redis + worker) | Medium |
| A13 | Health checks and graceful shutdown | Low |
| A14 | Comprehensive test suite (unit + integration + e2e) | High |

---

## 4. High-Level System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                          CLIENTS                                    │
│                  (Browser / Mobile / Postman)                       │
└──────────────────────────┬──────────────────────────────────────────┘
                           │ HTTPS
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      API GATEWAY LAYER                              │
│  ┌─────────────┐  ┌──────────────┐  ┌─────────────────────────┐   │
│  │ Rate Limiter │  │ Auth Guard   │  │ Request Validation Pipe │   │
│  └─────────────┘  └──────────────┘  └─────────────────────────┘   │
└──────────────────────────┬──────────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     NestJS APPLICATION                              │
│                                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐            │
│  │  Auth    │ │  Users   │ │  Events  │ │  Venues    │            │
│  │  Module  │ │  Module  │ │  Module  │ │  Module    │            │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐            │
│  │  Seats   │ │ Reserv-  │ │ Payments │ │  Tickets   │            │
│  │  Module  │ │ ations   │ │  Module  │ │  Module    │            │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘            │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────┐            │
│  │ Refunds  │ │ Waitlist │ │ Notif-   │ │  Admin/    │            │
│  │  Module  │ │  Module  │ │ ications │ │  Analytics │            │
│  └──────────┘ └──────────┘ └──────────┘ └────────────┘            │
│  ┌──────────────────────────────────────────────────────┐          │
│  │              Common / Shared Module                   │          │
│  │  (Guards, Decorators, Filters, Interceptors, Pipes)  │          │
│  └──────────────────────────────────────────────────────┘          │
└────────┬────────────────┬────────────────┬──────────────────────────┘
         │                │                │
         ▼                ▼                ▼
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│  PostgreSQL  │  │    Redis     │  │   BullMQ     │
│              │  │              │  │   Workers    │
│  - Users     │  │  - Sessions  │  │              │
│  - Events    │  │  - Seat locks│  │  - Email     │
│  - Venues    │  │  - Cache     │  │  - PDF gen   │
│  - Seats     │  │  - Rate limit│  │  - Cleanup   │
│  - Bookings  │  │              │  │  - Waitlist  │
│  - Payments  │  │              │  │  - Webhooks  │
│  - Tickets   │  │              │  │              │
│  - Refunds   │  │              │  │              │
│  - Audit Log │  │              │  │              │
└──────────────┘  └──────────────┘  └──────────────┘
                                           │
                                           ▼
                                    ┌──────────────┐
                                    │  External    │
                                    │  Services    │
                                    │              │
                                    │  - Stripe    │
                                    │  - SMTP      │
                                    │  - S3 (later)│
                                    └──────────────┘
```

### Architecture Decisions & Tradeoffs

| Decision | Choice | Why | Alternative considered |
|----------|--------|-----|----------------------|
| ORM | TypeORM | Best NestJS integration, decorator-based entities, migration support | Prisma (better DX but less flexible for raw queries) |
| Seat locking | Redis SET NX + TTL | Atomic, fast, auto-expires — perfect for temporary reservations | PostgreSQL advisory locks (slower, no auto-expire) |
| Job queue | BullMQ | Built on Redis (already in stack), reliable, delayed jobs, retries | RabbitMQ (more powerful but heavier for this use case) |
| Auth tokens | JWT access (15m) + refresh (7d) in DB | Stateless access checks + revocable refresh tokens | Session-based auth (doesn't scale horizontally as well) |
| Payment | Stripe-style with webhooks | Industry standard; never trust client-side payment confirmation | Direct charge (insecure, no async confirmation) |
| Caching | Redis with TTL per resource type | Fast reads for hot data (event listings), invalidate on writes | In-memory cache (lost on restart, not shared across instances) |
| Concurrency control | SELECT ... FOR UPDATE + Redis distributed lock | Belt-and-suspenders: DB guarantees + Redis speed | Optimistic locking only (more retries under high contention) |

---

## 5. Folder Structure

```
ticketvault/
├── docker-compose.yml
├── Dockerfile
├── .env.example
├── .env
├── .eslintrc.js
├── .prettierrc
├── nest-cli.json
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── README.md
│
├── src/
│   ├── main.ts                          # Bootstrap, Swagger, global pipes
│   ├── app.module.ts                    # Root module
│   │
│   ├── config/                          # Environment-based configuration
│   │   ├── app.config.ts
│   │   ├── database.config.ts
│   │   ├── redis.config.ts
│   │   ├── jwt.config.ts
│   │   ├── mail.config.ts
│   │   └── config.module.ts
│   │
│   ├── database/                        # Database setup & migrations
│   │   ├── database.module.ts
│   │   ├── migrations/
│   │   └── seeds/
│   │
│   ├── common/                          # Shared utilities
│   │   ├── decorators/
│   │   │   ├── current-user.decorator.ts
│   │   │   ├── roles.decorator.ts
│   │   │   └── public.decorator.ts
│   │   ├── guards/
│   │   │   ├── jwt-auth.guard.ts
│   │   │   ├── roles.guard.ts
│   │   │   └── throttle.guard.ts
│   │   ├── filters/
│   │   │   └── http-exception.filter.ts
│   │   ├── interceptors/
│   │   │   ├── logging.interceptor.ts
│   │   │   ├── transform.interceptor.ts
│   │   │   └── timeout.interceptor.ts
│   │   ├── pipes/
│   │   │   └── validation.pipe.ts
│   │   ├── dto/
│   │   │   └── pagination.dto.ts
│   │   ├── interfaces/
│   │   │   └── paginated-result.interface.ts
│   │   └── constants/
│   │       └── index.ts
│   │
│   ├── modules/
│   │   ├── auth/
│   │   │   ├── auth.module.ts
│   │   │   ├── auth.controller.ts
│   │   │   ├── auth.service.ts
│   │   │   ├── strategies/
│   │   │   │   ├── jwt.strategy.ts
│   │   │   │   └── jwt-refresh.strategy.ts
│   │   │   ├── dto/
│   │   │   │   ├── register.dto.ts
│   │   │   │   ├── login.dto.ts
│   │   │   │   ├── refresh-token.dto.ts
│   │   │   │   ├── forgot-password.dto.ts
│   │   │   │   └── reset-password.dto.ts
│   │   │   ├── entities/
│   │   │   │   └── refresh-token.entity.ts
│   │   │   └── guards/
│   │   │       └── jwt-refresh.guard.ts
│   │   │
│   │   ├── users/
│   │   │   ├── users.module.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── users.service.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-user.dto.ts
│   │   │   │   └── update-user.dto.ts
│   │   │   └── entities/
│   │   │       └── user.entity.ts
│   │   │
│   │   ├── events/
│   │   │   ├── events.module.ts
│   │   │   ├── events.controller.ts
│   │   │   ├── events.service.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-event.dto.ts
│   │   │   │   ├── update-event.dto.ts
│   │   │   │   └── query-events.dto.ts
│   │   │   └── entities/
│   │   │       └── event.entity.ts
│   │   │
│   │   ├── venues/
│   │   │   ├── venues.module.ts
│   │   │   ├── venues.controller.ts
│   │   │   ├── venues.service.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-venue.dto.ts
│   │   │   │   └── update-venue.dto.ts
│   │   │   └── entities/
│   │   │       └── venue.entity.ts
│   │   │
│   │   ├── seats/
│   │   │   ├── seats.module.ts
│   │   │   ├── seats.controller.ts
│   │   │   ├── seats.service.ts
│   │   │   ├── dto/
│   │   │   │   └── create-seat.dto.ts
│   │   │   └── entities/
│   │   │       └── seat.entity.ts
│   │   │
│   │   ├── reservations/
│   │   │   ├── reservations.module.ts
│   │   │   ├── reservations.controller.ts
│   │   │   ├── reservations.service.ts
│   │   │   ├── dto/
│   │   │   │   └── create-reservation.dto.ts
│   │   │   └── entities/
│   │   │       └── reservation.entity.ts
│   │   │
│   │   ├── payments/
│   │   │   ├── payments.module.ts
│   │   │   ├── payments.controller.ts
│   │   │   ├── payments.service.ts
│   │   │   ├── dto/
│   │   │   │   ├── create-payment.dto.ts
│   │   │   │   └── payment-webhook.dto.ts
│   │   │   └── entities/
│   │   │       └── payment.entity.ts
│   │   │
│   │   ├── tickets/
│   │   │   ├── tickets.module.ts
│   │   │   ├── tickets.controller.ts
│   │   │   ├── tickets.service.ts
│   │   │   ├── dto/
│   │   │   └── entities/
│   │   │       └── ticket.entity.ts
│   │   │
│   │   ├── refunds/
│   │   │   ├── refunds.module.ts
│   │   │   ├── refunds.controller.ts
│   │   │   ├── refunds.service.ts
│   │   │   ├── dto/
│   │   │   │   └── create-refund.dto.ts
│   │   │   └── entities/
│   │   │       └── refund.entity.ts
│   │   │
│   │   ├── waitlist/
│   │   │   ├── waitlist.module.ts
│   │   │   ├── waitlist.controller.ts
│   │   │   ├── waitlist.service.ts
│   │   │   ├── dto/
│   │   │   │   └── join-waitlist.dto.ts
│   │   │   └── entities/
│   │   │       └── waitlist-entry.entity.ts
│   │   │
│   │   ├── notifications/
│   │   │   ├── notifications.module.ts
│   │   │   ├── notifications.service.ts
│   │   │   └── templates/
│   │   │       ├── welcome.hbs
│   │   │       ├── ticket-confirmation.hbs
│   │   │       ├── password-reset.hbs
│   │   │       └── refund-processed.hbs
│   │   │
│   │   ├── admin/
│   │   │   ├── admin.module.ts
│   │   │   ├── admin.controller.ts
│   │   │   └── admin.service.ts
│   │   │
│   │   ├── promo-codes/
│   │   │   ├── promo-codes.module.ts
│   │   │   ├── promo-codes.controller.ts
│   │   │   ├── promo-codes.service.ts
│   │   │   ├── dto/
│   │   │   │   └── create-promo-code.dto.ts
│   │   │   └── entities/
│   │   │       └── promo-code.entity.ts
│   │   │
│   │   └── audit-log/
│   │       ├── audit-log.module.ts
│   │       ├── audit-log.service.ts
│   │       └── entities/
│   │           └── audit-log.entity.ts
│   │
│   └── jobs/                            # BullMQ processors
│       ├── jobs.module.ts
│       ├── queues.ts                    # Queue name constants
│       ├── processors/
│       │   ├── email.processor.ts
│       │   ├── ticket-pdf.processor.ts
│       │   ├── reservation-cleanup.processor.ts
│       │   ├── waitlist-promotion.processor.ts
│       │   └── payment-webhook.processor.ts
│       └── producers/
│           └── job-producer.service.ts
│
├── test/
│   ├── jest-e2e.json
│   ├── app.e2e-spec.ts
│   ├── auth.e2e-spec.ts
│   ├── reservations.e2e-spec.ts
│   └── helpers/
│       ├── test-database.ts
│       └── test-utils.ts
│
└── docs/
    ├── architecture.md
    ├── api-reference.md
    └── deployment.md
```

### Why this structure?

- **`modules/`** — Each domain is fully self-contained (controller + service + entities + DTOs). This mirrors NestJS best practices and makes it trivial to extract a module into a microservice later.
- **`common/`** — Cross-cutting concerns (guards, decorators, filters) live here. No module depends on another module's internals.
- **`config/`** — All env-dependent values centralized via `@nestjs/config` with typed config factories. Zero hardcoded values.
- **`jobs/`** — Separated from modules so workers can run in a separate process/container if needed (horizontal scaling for CPU-heavy ticket PDF generation).
- **`test/`** — E2E tests at root; unit tests colocated with source files (`*.spec.ts` next to the file they test).

---

## 6. Database Schema Design

### Entity Relationship Diagram (Textual)

```
┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│    users     │     │   venues     │     │   events     │
├──────────────┤     ├──────────────┤     ├──────────────┤
│ id (uuid) PK │     │ id (uuid) PK │◄────│ venue_id FK  │
│ email        │     │ name         │     │ id (uuid) PK │
│ password_hash│     │ address      │     │ title        │
│ first_name   │     │ city         │     │ description  │
│ last_name    │     │ capacity     │     │ category     │
│ role         │     │ seat_map_json│     │ date_time    │
│ is_verified  │     │ created_at   │     │ status       │
│ verify_token │     │ updated_at   │     │ base_price   │
│ reset_token  │     └──────────────┘     │ created_by FK│
│ reset_expires│            │              │ image_url    │
│ created_at   │            │              │ created_at   │
│ updated_at   │            ▼              │ updated_at   │
└──────┬───────┘     ┌──────────────┐     └──────┬───────┘
       │             │    seats     │            │
       │             ├──────────────┤            │
       │             │ id (uuid) PK │            │
       │             │ venue_id FK  │            │
       │             │ section      │            │
       │             │ row          │            │
       │             │ number       │            │
       │             │ tier         │            │
       │             │ price_mult   │            │
       │             │ is_active    │            │
       │             └──────┬───────┘            │
       │                    │                    │
       │                    ▼                    │
       │         ┌───────────────────┐           │
       │         │  event_seats      │           │
       │         ├───────────────────┤           │
       │         │ id (uuid) PK      │           │
       │         │ event_id FK  ─────┼───────────┘
       │         │ seat_id FK        │
       │         │ status            │  (AVAILABLE, LOCKED, SOLD)
       │         │ price             │  (base_price * price_mult)
       │         │ version (int)     │  ← optimistic lock column
       │         └────────┬──────────┘
       │                  │
       ▼                  ▼
┌───────────────────────────────────┐
│         reservations              │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ user_id FK                       │
│ event_id FK                      │
│ status                           │  (PENDING, CONFIRMED, EXPIRED, CANCELLED)
│ expires_at (timestamp)           │
│ total_amount (decimal)           │
│ promo_code_id FK (nullable)      │
│ discount_amount (decimal)        │
│ created_at                       │
│ updated_at                       │
└──────────────┬────────────────────┘
               │
               │  1:N
               ▼
┌───────────────────────────────────┐
│     reservation_seats             │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ reservation_id FK                │
│ event_seat_id FK                 │
│ price_at_reservation (decimal)   │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│         payments                  │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ reservation_id FK                │
│ user_id FK                       │
│ amount (decimal)                 │
│ currency (varchar)               │
│ status                           │  (PENDING, PROCESSING, COMPLETED, FAILED, REFUNDED)
│ provider (varchar)               │  ('stripe', 'mock')
│ provider_payment_id (varchar)    │
│ idempotency_key (varchar UNIQUE) │
│ metadata (jsonb)                 │
│ created_at                       │
│ updated_at                       │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│          tickets                  │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ ticket_number (varchar UNIQUE)   │  (e.g., TV-20260414-XXXX)
│ reservation_id FK                │
│ event_seat_id FK                 │
│ user_id FK                       │
│ status                           │  (ACTIVE, USED, CANCELLED, REFUNDED)
│ qr_code_data (varchar)           │
│ pdf_url (varchar, nullable)      │
│ issued_at                        │
│ created_at                       │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│          refunds                  │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ payment_id FK                    │
│ ticket_id FK (nullable)          │
│ user_id FK                       │
│ amount (decimal)                 │
│ reason (text)                    │
│ status                           │  (REQUESTED, APPROVED, PROCESSED, REJECTED)
│ admin_notes (text, nullable)     │
│ processed_by FK (nullable)       │  → users.id (admin)
│ processed_at (timestamp)         │
│ created_at                       │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│        waitlist_entries           │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ user_id FK                       │
│ event_id FK                      │
│ seat_tier (varchar, nullable)    │  (optional: specific tier preference)
│ quantity (int)                   │
│ status                           │  (WAITING, NOTIFIED, EXPIRED, FULFILLED)
│ notified_at (timestamp)          │
│ position (int)                   │  ← FIFO ordering
│ created_at                       │
│ UNIQUE(user_id, event_id)        │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│        promo_codes                │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ code (varchar UNIQUE)            │
│ discount_type                    │  (PERCENTAGE, FIXED)
│ discount_value (decimal)         │
│ max_uses (int)                   │
│ current_uses (int, default 0)    │
│ event_id FK (nullable)           │  → null = applies to all events
│ min_purchase (decimal, nullable) │
│ valid_from (timestamp)           │
│ valid_until (timestamp)          │
│ is_active (boolean)              │
│ created_at                       │
└───────────────────────────────────┘

┌───────────────────────────────────┐
│        refresh_tokens             │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ user_id FK                       │
│ token_hash (varchar)             │
│ family_id (uuid)                 │  ← for rotation detection
│ is_revoked (boolean)             │
│ expires_at (timestamp)           │
│ created_at                       │
│ replaced_by_id FK (nullable)     │  → self-reference
└───────────────────────────────────┘

┌───────────────────────────────────┐
│         audit_logs                │
├───────────────────────────────────┤
│ id (uuid) PK                     │
│ user_id FK (nullable)            │
│ action (varchar)                 │  (e.g., 'USER_LOGIN', 'TICKET_PURCHASED')
│ entity_type (varchar)            │
│ entity_id (uuid)                 │
│ old_value (jsonb, nullable)      │
│ new_value (jsonb, nullable)      │
│ ip_address (varchar)             │
│ user_agent (varchar)             │
│ created_at                       │
└───────────────────────────────────┘
```

### Key Schema Design Decisions

| Decision | Rationale |
|----------|-----------|
| **`event_seats` join table** | Decouples physical seats (venue) from event-specific state (availability, dynamic pricing). Same venue can host many events, each with independent seat status. |
| **`version` column on `event_seats`** | Enables optimistic locking. On concurrent booking, `UPDATE ... WHERE version = :expected` detects conflicts without full table locks. |
| **`reservation_seats` join table** | A reservation can include multiple seats. Price is snapshotted at reservation time to protect against price changes. |
| **`idempotency_key` on payments** | Prevents duplicate charges if a payment request is retried (network timeout, webhook retry). Industry-standard pattern. |
| **`family_id` on refresh tokens** | If a token is reused after rotation, we detect the family and revoke ALL tokens in that family — mitigates refresh token theft. |
| **Separate `tickets` from `reservations`** | A reservation is the business transaction. Tickets are the deliverable artifacts (with QR codes, PDFs). Clean lifecycle separation. |
| **`position` on waitlist** | Explicit FIFO ordering. When seats free up, the lowest-position entry gets notified first. |
| **`jsonb` for audit log values** | Flexible schema-less change tracking. Can record before/after state of any entity type without schema migrations. |
| **All PKs are UUIDs** | Non-sequential IDs prevent enumeration attacks (IDOR). No one can guess `/tickets/5` vs `/tickets/6`. |

### Indexes (Performance Critical)

```sql
-- Hot query: available seats for an event
CREATE INDEX idx_event_seats_event_status ON event_seats(event_id, status);

-- Hot query: user's reservations
CREATE INDEX idx_reservations_user ON reservations(user_id, created_at DESC);

-- Hot query: expired reservations cleanup
CREATE INDEX idx_reservations_expires ON reservations(status, expires_at) WHERE status = 'PENDING';

-- Waitlist ordering
CREATE INDEX idx_waitlist_event_position ON waitlist_entries(event_id, position) WHERE status = 'WAITING';

-- Audit log queries by admin
CREATE INDEX idx_audit_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX idx_audit_user ON audit_logs(user_id, created_at DESC);

-- Event search
CREATE INDEX idx_events_search ON events(status, date_time, category);

-- Unique constraints already create indexes on: email, ticket_number, promo code, idempotency_key
```

---

## 7. REST API Endpoints

### Auth Module
```
POST   /api/v1/auth/register              Register new user
POST   /api/v1/auth/login                 Login (returns access + refresh token)
POST   /api/v1/auth/refresh               Rotate refresh token
POST   /api/v1/auth/logout                Revoke refresh token
POST   /api/v1/auth/verify-email          Verify email with token
POST   /api/v1/auth/forgot-password       Send password reset email
POST   /api/v1/auth/reset-password        Reset password with token
GET    /api/v1/auth/me                    Get current user profile
```

### Users Module (Admin)
```
GET    /api/v1/users                      List all users (admin, paginated)
GET    /api/v1/users/:id                  Get user details (admin)
PATCH  /api/v1/users/:id                  Update user (admin: change role, ban)
DELETE /api/v1/users/:id                  Soft-delete user (admin)
PATCH  /api/v1/users/me                   Update own profile
```

### Events Module
```
POST   /api/v1/events                     Create event (admin)
GET    /api/v1/events                     List events (public, paginated, filterable)
GET    /api/v1/events/:id                 Get event details (public)
PATCH  /api/v1/events/:id                 Update event (admin)
DELETE /api/v1/events/:id                 Cancel event (admin, soft-delete)
GET    /api/v1/events/:id/seats           Get seat map with availability for event
GET    /api/v1/events/:id/analytics       Get event analytics (admin)
```

### Venues Module (Admin)
```
POST   /api/v1/venues                     Create venue
GET    /api/v1/venues                     List venues (paginated)
GET    /api/v1/venues/:id                 Get venue details with seat layout
PATCH  /api/v1/venues/:id                 Update venue
DELETE /api/v1/venues/:id                 Delete venue (only if no future events)
```

### Seats Module (Admin)
```
POST   /api/v1/venues/:venueId/seats/bulk Create seats in bulk for a venue
GET    /api/v1/venues/:venueId/seats      List all seats of a venue
PATCH  /api/v1/seats/:id                  Update seat (e.g., disable)
```

### Reservations Module
```
POST   /api/v1/reservations               Create reservation (lock seats, start timer)
GET    /api/v1/reservations               List my reservations (paginated)
GET    /api/v1/reservations/:id           Get reservation details
DELETE /api/v1/reservations/:id           Cancel reservation (releases seats)
```

### Payments Module
```
POST   /api/v1/payments                   Initiate payment for a reservation
GET    /api/v1/payments/:id               Get payment status
POST   /api/v1/payments/webhook           Payment provider webhook (Stripe-style)
GET    /api/v1/payments/history            My payment history (paginated)
```

### Tickets Module
```
GET    /api/v1/tickets                    List my tickets (paginated)
GET    /api/v1/tickets/:id               Get ticket details
GET    /api/v1/tickets/:id/download       Download ticket PDF
POST   /api/v1/tickets/:id/validate       Validate ticket (e.g., at venue entry — admin)
```

### Refunds Module
```
POST   /api/v1/refunds                    Request refund (user)
GET    /api/v1/refunds                    List my refund requests
GET    /api/v1/refunds/:id               Get refund details

# Admin
GET    /api/v1/admin/refunds              List all refund requests (admin, paginated)
PATCH  /api/v1/admin/refunds/:id          Approve/reject refund (admin)
```

### Waitlist Module
```
POST   /api/v1/events/:eventId/waitlist   Join waitlist for event
GET    /api/v1/waitlist                   List my waitlist entries
DELETE /api/v1/waitlist/:id              Leave waitlist
```

### Promo Codes Module (Admin)
```
POST   /api/v1/promo-codes                Create promo code
GET    /api/v1/promo-codes                List promo codes (paginated)
PATCH  /api/v1/promo-codes/:id            Update promo code
DELETE /api/v1/promo-codes/:id            Deactivate promo code
POST   /api/v1/promo-codes/validate       Validate a promo code (user, during checkout)
```

### Admin / Analytics Module
```
GET    /api/v1/admin/dashboard            Dashboard summary (total revenue, bookings, etc.)
GET    /api/v1/admin/analytics/revenue    Revenue analytics (by day/week/month, by event)
GET    /api/v1/admin/analytics/bookings   Booking analytics
GET    /api/v1/admin/analytics/events     Event performance analytics
GET    /api/v1/admin/audit-logs           Audit log viewer (paginated, filterable)
```

### Health
```
GET    /api/v1/health                     Health check (DB + Redis connectivity)
```

**Total: ~50 endpoints** — enough complexity to demonstrate real API design without being bloated.

---

## 8. Technical Challenges & Solutions

### Challenge 1: Preventing Double-Selling of Seats
**Problem:** Two users click "reserve" on the same seat at the same millisecond. Without protection, both get a confirmation and you've sold one seat twice.

**Solution (Two-layer defense):**
1. **Redis distributed lock** — `SET seat:{eventSeatId}:lock {userId} NX EX 600` (atomic, 10-min TTL). First writer wins, second gets immediate rejection. This is the fast path.
2. **PostgreSQL `SELECT ... FOR UPDATE`** — Inside the reservation transaction, lock the `event_seats` rows. Even if Redis fails, the DB prevents inconsistency.
3. **Optimistic lock (`version` column)** — As a tertiary check, `UPDATE event_seats SET status = 'LOCKED', version = version + 1 WHERE id = :id AND version = :expected AND status = 'AVAILABLE'` — affected rows = 0 means conflict.

**Interview talking point:** "I implemented a three-layer concurrency control strategy: Redis distributed locks for speed, PostgreSQL row-level locks for correctness, and optimistic versioning as a final guard."

---

### Challenge 2: Reservation Expiration (Seat Release)
**Problem:** User reserves seats but never pays. Seats are locked forever.

**Solution:**
- When a reservation is created, enqueue a BullMQ **delayed job** with the same TTL (e.g., 10 minutes).
- When the job fires, check if the reservation is still PENDING. If yes → set status to EXPIRED, release Redis locks, set `event_seats.status = AVAILABLE`.
- If the user already paid, the job finds status = CONFIRMED and does nothing (idempotent).

**Why BullMQ over `setTimeout`?** BullMQ jobs survive server restarts. `setTimeout` is in-process and dies with the instance.

---

### Challenge 3: Payment Webhook Reliability
**Problem:** Payment provider (Stripe) sends a webhook confirming payment. If our server is down or crashes mid-processing, the payment is lost.

**Solution:**
- **Idempotency keys** on payments — processing the same webhook twice is safe.
- **Webhook signature verification** — reject tampered payloads (HMAC-SHA256).
- Store webhook events in a `payment_webhooks` table before processing, ensuring we have a record even if processing fails.
- Process webhook in a BullMQ job with retry logic (exponential backoff, 3 retries).
- On success: mark payment COMPLETED → confirm reservation → issue tickets → send email.
- The entire flow is inside a **database transaction** — all-or-nothing.

---

### Challenge 4: Refresh Token Theft Detection
**Problem:** If a refresh token is stolen, the attacker can mint unlimited access tokens.

**Solution: Token family rotation detection.**
- Each refresh token belongs to a `family_id`.
- On refresh, the old token is revoked and a new one is issued (same family).
- If a **revoked** token is used (the attacker replays the stolen one after the real user already refreshed), we detect reuse → **revoke the entire family** → force re-login.
- This is the same strategy used by Auth0.

---

### Challenge 5: Waitlist Auto-Promotion
**Problem:** When a refund frees up seats, waitlisted users should be notified automatically, in FIFO order.

**Solution:**
- Refund processing emits an event (NestJS `EventEmitter2`).
- The waitlist service listens for `seats.freed` events.
- It queries waitlist entries for that event, ordered by `position`.
- For each eligible entry: send notification email, set status to NOTIFIED, create a time-limited reservation hold (e.g., 30 minutes for them to purchase).
- If they don't act in time, the reservation expires and the next person is promoted (another delayed BullMQ job).

---

### Challenge 6: Atomic Multi-Seat Reservation
**Problem:** User wants seats A1, A2, A3. If A2 is taken mid-request, we shouldn't book A1 and A3 and leave A2 out — it's all or nothing.

**Solution:**
- All seat locks are acquired in a single Redis pipeline (MULTI/EXEC) or Lua script for atomicity.
- The DB transaction locks all `event_seats` rows in a consistent order (sorted by ID) to prevent deadlocks.
- If any seat fails, the entire transaction rolls back and all Redis locks are released.

---

### Challenge 7: High-Performance Event Listing
**Problem:** Event listing is the hottest endpoint. Hitting PostgreSQL on every request doesn't scale.

**Solution:**
- Cache event listings in Redis with a sensible TTL (30 seconds for the main listing, 5 minutes for individual event details).
- On event create/update/delete, invalidate the relevant cache keys.
- Use `Cache-Control` headers for CDN-level caching if deployed behind a reverse proxy.
- Pagination uses cursor-based pagination for large datasets (more efficient than OFFSET for deep pages).

---

## 9. Development Roadmap

The order below respects dependency chains — you can't build reservations without seats, can't test payments without reservations, etc.

### Sprint 1: Foundation (Days 1-2)
- [ ] Project initialization (NestJS CLI, dependencies)
- [ ] Environment configuration module
- [ ] PostgreSQL + TypeORM setup with migrations
- [ ] Redis connection module
- [ ] Global pipes, filters, interceptors
- [ ] Health check endpoint
- [ ] Docker Compose (app + postgres + redis)
- [ ] Base response format and error handling

### Sprint 2: Auth & Users (Days 3-5)
- [ ] User entity and migration
- [ ] Registration with email verification
- [ ] Login with JWT access token (15m) + refresh token (7d)
- [ ] Refresh token rotation with family tracking
- [ ] Password reset flow
- [ ] RBAC: roles guard, roles decorator
- [ ] User profile endpoints
- [ ] Admin user management endpoints
- [ ] Rate limiting on auth endpoints

### Sprint 3: Venues & Events (Days 6-8)
- [ ] Venue entity, CRUD, seat layout
- [ ] Seat entity, bulk creation
- [ ] Event entity, CRUD
- [ ] Event-seat linking (generate `event_seats` when event is created for a venue)
- [ ] Event listing with pagination, filtering, sorting
- [ ] Redis caching for event listings
- [ ] Event search (by category, date range, price range, city)

### Sprint 4: Seat Reservation (Days 9-11) ← **This is the hardest sprint**
- [ ] Redis seat locking implementation
- [ ] Reservation creation (multi-seat, atomic)
- [ ] Concurrency testing (simulate 100 concurrent reservation attempts)
- [ ] BullMQ setup for reservation expiration
- [ ] Reservation cancellation (release locks)
- [ ] Promo code validation and discount application

### Sprint 5: Payments & Tickets (Days 12-14)
- [ ] Payment entity and initiation
- [ ] Mock payment provider (simulates Stripe behavior)
- [ ] Webhook handler with signature verification
- [ ] Idempotent payment processing
- [ ] Ticket issuance on successful payment
- [ ] Ticket PDF generation (background job)
- [ ] Confirmation email (background job)
- [ ] Payment history

### Sprint 6: Refunds & Waitlist (Days 15-16)
- [ ] Refund request creation
- [ ] Admin refund approval/rejection
- [ ] Automatic seat release on refund
- [ ] Waitlist join/leave
- [ ] Waitlist auto-promotion on seat release
- [ ] Notification system for waitlist events

### Sprint 7: Admin & Analytics (Days 17-18)
- [ ] Admin dashboard aggregation queries
- [ ] Revenue analytics (GROUP BY time, event)
- [ ] Booking analytics
- [ ] Audit log module and interceptor
- [ ] Admin refund management

### Sprint 8: Polish & Testing (Days 19-21)
- [ ] Unit tests for all services (80%+ coverage target)
- [ ] Integration tests for critical flows (booking, payment, refund)
- [ ] E2E API tests for complete user journeys
- [ ] Swagger documentation review and enhancement
- [ ] Error message cleanup
- [ ] README with architecture diagrams, setup instructions
- [ ] Final Docker optimization (multi-stage build)

---

### What Makes This Project Stand Out on a CV

| What recruiters see | What it demonstrates |
|---------------------|---------------------|
| **Distributed seat locking** | You understand concurrency and distributed systems |
| **Three-layer concurrency control** | Deep knowledge of pessimistic/optimistic locking |
| **BullMQ job queue** | Async processing, reliability, background workers |
| **Refresh token rotation with theft detection** | Security awareness beyond basic JWT |
| **Idempotent payment processing** | You understand real payment system challenges |
| **Webhook handling** | Event-driven architecture, external system integration |
| **Redis caching with invalidation** | Performance optimization, caching strategies |
| **Role-based access control** | Authorization design, not just authentication |
| **Database design with 12+ entities** | Strong relational modeling skills |
| **Audit logging** | Compliance awareness, enterprise thinking |
| **Docker + CI/CD ready** | DevOps maturity |
| **50+ REST endpoints** | Full API design experience |
| **Comprehensive testing** | QA discipline |

---

**Phase 1 is complete.** When you're ready, confirm and I'll proceed to **Phase 2: Detailed Module Architecture** — where I'll break down each module's purpose, responsibilities, entities, endpoints, service logic, security concerns, and validation rules before writing a single line of code.

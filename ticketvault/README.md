# TicketVault

Production-grade event ticketing platform backend built with NestJS, TypeScript, PostgreSQL, Redis and BullMQ.

## Overview

TicketVault is a fully-featured REST API that handles the complete event ticketing lifecycle: venue/seat management, event publishing, real-time seat reservations with dual-layer concurrency control, payment processing, automatic ticket generation with QR codes, refunds, waitlist management, and promotional codes.

### Key Engineering Highlights

- **Dual-layer seat locking** — Redis distributed locks for speed + PostgreSQL `SELECT … FOR UPDATE` for transactional correctness
- **Event-driven architecture** — `payment.completed` triggers ticket generation; `refund.processed` triggers waitlist notification
- **State machines** — Enforced status transitions on events, reservations, payments, tickets, and refunds
- **BullMQ scheduled jobs** — Automatic expiration of stale reservations (30 s) and waitlist offers (60 s)
- **JWT auth with refresh-token rotation** — Family-based token revocation on reuse detection
- **Idempotent payments** — Client-supplied idempotency key prevents double charges
- **Ticket QR validation** — HMAC-signed payloads verified at the gate with single-scan enforcement
- **Fire-and-forget audit logging** — Every state-changing action is recorded without blocking the request

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | NestJS 11 / TypeScript 5 |
| Database | PostgreSQL 16 via TypeORM |
| Cache / Locks | Redis 7 via ioredis |
| Job Queue | BullMQ (`@nestjs/bullmq`) |
| Auth | Passport JWT + bcrypt |
| Validation | class-validator / class-transformer |
| Rate Limiting | `@nestjs/throttler` |
| API Docs | Swagger / OpenAPI at `/api/docs` |
| CI/CD | GitHub Actions (lint → build → test → Docker) |
| Containerisation | Multi-stage Docker + docker-compose |

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        API Gateway (NestJS)                     │
│  GlobalPrefix: /api/v1  │  Swagger: /api/docs  │  CORS enabled │
├─────────────┬────────────┬──────────────┬───────────────────────┤
│  Auth       │  Events    │ Reservations │  Payments             │
│  Users      │  Venues    │ Tickets      │  Refunds              │
│  Seats      │  PromoCodes│ Waitlist     │  AuditLog             │
├─────────────┴────────────┴──────────────┴───────────────────────┤
│                    Event Bus (EventEmitter2)                    │
├─────────────────────────┬───────────────────────────────────────┤
│   PostgreSQL (TypeORM)  │  Redis (ioredis) + BullMQ Queues     │
└─────────────────────────┴───────────────────────────────────────┘
```

### Request Flow — Booking a Ticket

```
Client
  │
  ├─ POST /auth/register  →  create account
  ├─ POST /auth/login     →  receive JWT access + refresh tokens
  │
  ├─ GET  /events         →  browse published events
  ├─ GET  /events/:id/seats?status=AVAILABLE
  │
  ├─ POST /reservations   →  Redis lock seats → PG transaction → PENDING reservation (10 min TTL)
  ├─ POST /payments       →  idempotency check → mock gateway → CONFIRMED reservation → seats SOLD
  │                           └─ emits payment.completed
  │                               ├─ TicketsService  → generates tickets with QR payloads
  │                               └─ AuditLogService → logs the event
  │
  ├─ GET  /tickets        →  view issued tickets
  └─ POST /tickets/validate   →  gate scan: verify HMAC, mark USED
```

### Concurrency Control

```
          ┌──────────────┐   NX + TTL    ┌───────┐
  User A  │  POST /reserv │─────────────▶│ Redis │  Layer 1: distributed lock
  User B  │  POST /reserv │──── FAIL ◀───│       │  (fast rejection)
          └──────┬───────┘               └───────┘
                 │ lock acquired
                 ▼
          ┌──────────────┐  FOR UPDATE   ┌──────────┐
          │  DB Txn      │─────────────▶│PostgreSQL │  Layer 2: row-level lock
          │  lock seats  │              │          │  (transactional guarantee)
          │  create resv │              │          │
          └──────────────┘              └──────────┘
```

## API Endpoints

### Auth
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/auth/register` | Public | Register a new account |
| POST | `/auth/login` | Public | Login, receive JWT tokens |
| POST | `/auth/refresh` | Public | Rotate access token |
| POST | `/auth/logout` | User | Revoke refresh token |
| POST | `/auth/verify-email` | Public | Verify email with token |
| POST | `/auth/forgot-password` | Public | Request password reset |
| POST | `/auth/reset-password` | Public | Reset password with token |
| GET  | `/auth/me` | User | Get current user profile |

### Users
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET  | `/users/me` | User | Get own profile |
| PATCH | `/users/me` | User | Update own profile |
| GET  | `/users` | Admin | List all users (paginated, searchable) |
| GET  | `/users/:id` | Admin | Get user by ID |
| PATCH | `/users/:id` | Admin | Update user role/status |

### Venues
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET  | `/venues` | Public | List active venues |
| GET  | `/venues/:id` | Public | Get venue details |
| POST | `/venues` | Admin | Create venue |
| PATCH | `/venues/:id` | Admin | Update venue |

### Seats (venue seat templates)
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/seats` | Admin | Add seats to a venue |
| GET  | `/seats/venue/:venueId` | Public | List seats for a venue |

### Events
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET  | `/events` | Public | List published events (paginated, filterable) |
| GET  | `/events/:id` | Public | Get event with venue details |
| GET  | `/events/:id/seats` | Public | List event seats (filterable by status) |
| GET  | `/events/:id/seats/count` | Public | Available seat count |
| POST | `/events` | Admin | Create event (DRAFT) |
| PATCH | `/events/:id` | Admin | Update event / change status |

### Reservations
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/reservations` | User | Reserve seats (10 min hold) |
| GET  | `/reservations` | User | List my reservations |
| GET  | `/reservations/:id` | User/Admin | Get reservation details |
| PATCH | `/reservations/:id/cancel` | User | Cancel pending reservation |
| POST | `/reservations/expire` | Admin | Trigger manual expiration sweep |

### Payments
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/payments` | User | Pay for reservation (idempotent) |
| GET  | `/payments` | User | List my payments |
| GET  | `/payments/:id` | User/Admin | Get payment details |

### Tickets
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET  | `/tickets` | User | List my tickets |
| GET  | `/tickets/:id` | User/Admin | Get ticket details |
| GET  | `/tickets/event/:eventId` | Admin | List event tickets |
| POST | `/tickets/validate` | Admin | Gate scan — validate QR/ticket number |

### Refunds
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/refunds` | User | Request a refund for a ticket |
| GET  | `/refunds` | User | List my refund requests |
| GET  | `/refunds/:id` | User/Admin | Get refund details |
| PATCH | `/refunds/:id/process` | Admin | Approve/reject refund |

### Promo Codes
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/promo-codes` | Admin | Create promo code |
| GET  | `/promo-codes` | Admin | List all promo codes |
| GET  | `/promo-codes/:id` | Admin | Get promo code details |
| PATCH | `/promo-codes/:id` | Admin | Update promo code |
| DELETE | `/promo-codes/:id` | Admin | Delete promo code |
| POST | `/promo-codes/apply` | User | Preview discount calculation |

### Waitlist
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/waitlist` | User | Join waitlist for event + tier |
| GET  | `/waitlist` | User | List my waitlist entries |
| PATCH | `/waitlist/:id/leave` | User | Cancel waitlist entry |
| GET  | `/waitlist/event/:eventId` | Admin | List waitlist for event |

> All endpoints are prefixed with `/api/v1`. Full interactive documentation is available at `/api/docs` when the server is running.

## Project Structure

```
src/
├── main.ts                          # Bootstrap, global pipes/filters/interceptors
├── app.module.ts                    # Root module — wires all feature modules
├── config/                          # Typed config factories
│   ├── app.config.ts
│   ├── database.config.ts
│   ├── jwt.config.ts
│   ├── mail.config.ts
│   └── redis.config.ts
├── database/
│   └── database.module.ts           # TypeORM async configuration
├── common/
│   ├── decorators/                  # @CurrentUser, @Roles, @Public
│   ├── dto/                         # Shared PaginationDto
│   ├── enums/                       # All domain enums (single source of truth)
│   ├── filters/                     # AllExceptionsFilter (HTTP + DB errors)
│   ├── guards/                      # RolesGuard
│   ├── interceptors/                # Logging, Transform, Timeout
│   └── interfaces/                  # PaginatedResult + paginate helper
└── modules/
    ├── auth/                        # Register, login, refresh, logout, email verify, password reset
    ├── users/                       # Profile self-service + admin user management
    ├── venues/                      # Venue CRUD
    ├── seats/                       # Venue seat template management
    ├── events/                      # Event CRUD + status machine + EventSeat generation
    ├── reservations/                # Dual-lock seat reservation + expiry
    ├── payments/                    # Idempotent payment processing + event emission
    ├── tickets/                     # Auto-generation on payment + QR validation
    ├── refunds/                     # Request/approve/reject + seat release events
    ├── waitlist/                    # FIFO waitlist + notification on seat freed
    ├── promo-codes/                 # Code CRUD + discount calculation
    ├── audit-log/                   # Fire-and-forget audit trail
    └── jobs/                        # BullMQ schedulers for reservation + waitlist expiry
```

## Getting Started

### Prerequisites

- **Node.js** 20+
- **PostgreSQL** 16+
- **Redis** 7+
- npm 9+

### Option 1 — Local Development

```bash
# 1. Clone and install
git clone <repo-url> && cd ticketvault
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env with your database and Redis credentials

# 3. Start dependencies (if not already running)
# PostgreSQL and Redis must be accessible on the configured host/port

# 4. Run in development mode (hot-reload)
npm run start:dev
```

The API is now available at `http://localhost:3000/api/v1` and Swagger docs at `http://localhost:3000/api/docs`.

### Option 2 — Docker Compose (recommended)

```bash
# Start PostgreSQL, Redis, and the API in one command
docker compose up --build
```

This will:
- Start PostgreSQL 16 and Redis 7 with health checks
- Build the API with multi-stage Docker (node:20-alpine, non-root user)
- Auto-create database tables via TypeORM `synchronize` (development mode)
- Expose the API on port 3000

### Seed Demo Data

```bash
npm run seed
```

This creates:
- **Admin user**: `admin@ticketvault.com` / `Admin123!` (SUPER_ADMIN)
- **Regular user**: `user@ticketvault.com` / `User123!`
- **Venue**: Grand Arena (Montreal) with 20 seats (VIP, Premium, Standard)
- **Event**: Summer Music Festival 2026 — already PUBLISHED with 20 bookable seats
- **Promo code**: `WELCOME20` — 20% off, valid all year

The script is idempotent — safe to run multiple times.

### Verify It's Running

```bash
# Health check (DB + Redis)
curl http://localhost:3000/api/v1/health

# Swagger UI
open http://localhost:3000/api/docs

# Quick smoke test
curl http://localhost:3000/api/v1/events
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `NODE_ENV` | `development` | `development` / `production` / `test` |
| `APP_PORT` | `3000` | HTTP listen port |
| `APP_URL` | `http://localhost:3000` | Base URL for links |
| `FRONTEND_URL` | `http://localhost:4200` | CORS origin |
| `DB_HOST` | `localhost` | PostgreSQL host |
| `DB_PORT` | `5432` | PostgreSQL port |
| `DB_USERNAME` | `postgres` | PostgreSQL user |
| `DB_PASSWORD` | `postgres` | PostgreSQL password |
| `DB_NAME` | `ticketvault` | PostgreSQL database name |
| `REDIS_HOST` | `localhost` | Redis host |
| `REDIS_PORT` | `6379` | Redis port |
| `REDIS_PASSWORD` | *(empty)* | Redis password |
| `JWT_ACCESS_SECRET` | — | Access token signing secret (min 32 chars) |
| `JWT_ACCESS_EXPIRY` | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | — | Refresh token signing secret (min 32 chars) |
| `JWT_REFRESH_EXPIRY` | `7d` | Refresh token TTL |
| `TICKET_HMAC_SECRET` | — | HMAC key for QR ticket payloads |
| `RESERVATION_TTL_MINUTES` | `10` | Seat hold duration before auto-expiry |
| `MAIL_HOST` | `smtp.mailtrap.io` | SMTP host |
| `MAIL_PORT` | `587` | SMTP port |
| `MAIL_USER` | — | SMTP username |
| `MAIL_PASS` | — | SMTP password |
| `MAIL_FROM` | `noreply@ticketvault.com` | Sender address |

## Testing

```bash
# Unit tests
npm run test

# Unit tests with coverage
npm run test:cov

# End-to-end tests (requires PostgreSQL + Redis running)
npm run test:e2e

# Watch mode
npm run test:watch
```

The e2e test suite covers the full booking flow: register → login → create venue → add seats → create event → publish → reserve seats → pay → receive tickets → apply promo code → request refund → waitlist notification → status transition guards.

## CI/CD

The GitHub Actions pipeline (`.github/workflows/ci.yml`) runs on every push and PR to `main`:

1. **Lint & Build** — ESLint + TypeScript compilation
2. **Test** — Unit + e2e tests against PostgreSQL 16 and Redis 7 service containers
3. **Docker** — Builds the production image to verify the Dockerfile

## Domain Model

```
User ─┬─< Reservation ──< ReservationSeat >── EventSeat >── Seat
      │          │                                  │
      │          └──< Payment                      Event >── Venue
      │                  │
      ├─< Ticket ────────┘
      ├─< Refund
      ├─< WaitlistEntry
      └─< AuditLog

PromoCode (standalone, optionally scoped to an Event)
```

### State Machines

**Event**: `DRAFT → PUBLISHED → SOLD_OUT → COMPLETED` (also `→ CANCELLED` from DRAFT/PUBLISHED/SOLD_OUT)

**Reservation**: `PENDING → CONFIRMED` (on payment) or `PENDING → EXPIRED` (TTL) or `PENDING → CANCELLED` (user)

**Payment**: `PENDING → PROCESSING → COMPLETED` or `→ FAILED` or `→ REFUNDED`

**Ticket**: `ACTIVE → USED` (gate scan) or `→ CANCELLED` or `→ REFUNDED`

**Refund**: `REQUESTED → APPROVED → PROCESSED` or `→ REJECTED`

**Waitlist**: `WAITING → NOTIFIED → FULFILLED` or `→ EXPIRED` or `→ CANCELLED`

## Scripts

| Command | Description |
|---------|-------------|
| `npm run start:dev` | Start with hot-reload |
| `npm run start:debug` | Start with debugger attached |
| `npm run build` | Compile TypeScript |
| `npm run start:prod` | Run compiled output |
| `npm run lint` | ESLint with auto-fix |
| `npm run format` | Prettier formatting |
| `npm run seed` | Seed database with demo data |
| `npm run test` | Run unit tests |
| `npm run test:e2e` | Run end-to-end tests |
| `npm run test:cov` | Test coverage report |

## License

[MIT](LICENSE)
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

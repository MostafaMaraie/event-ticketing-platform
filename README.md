# TicketVault — Event Ticketing Platform

A full-stack event ticketing platform with real-time seat reservation, built with **Next.js** and **NestJS**.

## Overview

TicketVault handles the complete event ticketing lifecycle: venue and seat management, event publishing, real-time seat reservations with dual-layer concurrency control (Redis + PostgreSQL), payment processing, automatic ticket generation with QR codes, refunds, waitlist management, and promotional codes.

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 · React 19 · TypeScript · Tailwind CSS v4 |
| Backend | NestJS 11 · TypeScript · TypeORM |
| Database | PostgreSQL 16+ |
| Cache / Locks | Redis 7 · ioredis |
| Job Queue | BullMQ |
| Auth | JWT (access + refresh token rotation) · bcrypt |
| API Docs | Swagger / OpenAPI at `/api/docs` |

### Key Features

- **Dual-layer seat locking** — Redis distributed locks + PostgreSQL `SELECT … FOR UPDATE`
- **JWT auth with refresh-token rotation** — family-based revocation on reuse detection
- **Idempotent payments** — client-supplied idempotency key prevents double charges
- **Ticket QR validation** — HMAC-signed payloads verified at the gate
- **BullMQ scheduled jobs** — automatic expiration of stale reservations and waitlist offers
- **Role-based access control** — USER, ADMIN, SUPER_ADMIN
- **Premium UI** — cinematic design with Playfair Display, gold accents, smooth animations

## Project Structure

```
├── frontend/          # Next.js 16 app (React 19, Tailwind CSS v4)
├── ticketvault/       # NestJS REST API backend
├── PHASE1_PLANNING.md # Feature list & architecture planning
├── PHASE2_ARCHITECTURE.md
└── PHASE3_REVISED_ARCHITECTURE.md
```

## Getting Started

### Prerequisites

- **Node.js** 20+
- **PostgreSQL** 16+
- **Redis** 7+ (optional for local dev — backend can run without it)

### 1. Backend Setup

```bash
cd ticketvault
npm install

# Configure environment
cp .env.example .env
# Edit .env — set DB_PASSWORD, JWT secrets, etc.

# Start in development mode
npm run start:dev
```

The API runs at `http://localhost:3000/api/v1` with Swagger docs at `http://localhost:3000/api/docs`.

**Seed demo data** (creates sample users, venue, event, promo code):

```bash
npm run seed
```

Demo accounts after seeding:
- Admin: `admin@ticketvault.com` / `Admin123!`
- User: `user@ticketvault.com` / `User123!`

### 2. Frontend Setup

```bash
cd frontend
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local — set the API URL to match your backend

# Start dev server
npm run dev
```

The frontend runs at `http://localhost:3000` by default.

> **Note:** If the backend also runs on port 3000, set `APP_PORT=3001` in the backend `.env` and update `NEXT_PUBLIC_API_URL` in the frontend `.env.local` accordingly.

### 3. Docker (Backend + Dependencies)

```bash
cd ticketvault
docker compose up --build
```

This starts PostgreSQL, Redis, and the API together.

## Environment Variables

### Backend (`ticketvault/.env`)

See [`ticketvault/.env.example`](ticketvault/.env.example) for all variables. Key ones:

| Variable | Default | Description |
|----------|---------|-------------|
| `APP_PORT` | `3000` | API listen port |
| `FRONTEND_URL` | `http://localhost:4200` | Allowed CORS origin |
| `DB_PASSWORD` | `postgres` | PostgreSQL password |
| `JWT_ACCESS_SECRET` | — | Access token signing secret |
| `JWT_REFRESH_SECRET` | — | Refresh token signing secret |
| `REDIS_ENABLED` | `true` | Set to `false` to skip Redis-dependent modules |

### Frontend (`frontend/.env.local`)

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:3000/api/v1` | Backend API base URL |

## API Documentation

When the backend is running, interactive Swagger docs are available at:

```
http://localhost:<APP_PORT>/api/docs
```

See [`ticketvault/README.md`](ticketvault/README.md) for the full API endpoint reference.

## Testing

```bash
cd ticketvault

# Unit tests
npm run test

# E2E tests (requires PostgreSQL + Redis)
npm run test:e2e

# Coverage
npm run test:cov
```

## License

MIT

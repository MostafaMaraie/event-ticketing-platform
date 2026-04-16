# TicketVault — Revised Architecture & Implementation Plan

---

## A. Revised Project Summary

**TicketVault** is a production-style event ticketing platform backend built as a **modular monolith** using NestJS, PostgreSQL, Redis, and BullMQ. The system supports real-time seat reservation with Redis-based distributed locking and PostgreSQL transactional correctness to prevent double-selling, JWT authentication with secure refresh token rotation, role-based access control, a gateway-agnostic payment flow with webhook handling, refund processing, waitlist management, and background job orchestration.

The architecture emphasizes clean module boundaries — each domain (auth, events, reservations, payments, tickets) is fully self-contained and could be extracted into a separate service if the system needed to scale horizontally. Concurrency safety is achieved through a two-layer strategy: Redis `SET NX` for fast temporary seat holds, and `SELECT ... FOR UPDATE` within PostgreSQL transactions for final booking correctness. Optimistic versioning is available as an optional defense-in-depth layer.

The project is Dockerized, includes Swagger API documentation, and is designed for CI/CD deployment.

> **CV line:** Designed and built a modular-monolith event ticketing backend (NestJS/PostgreSQL/Redis/BullMQ) with distributed seat locking, JWT refresh token rotation with reuse detection, webhook-based payment processing, background job orchestration, and comprehensive concurrency controls — Dockerized with full Swagger documentation and test coverage.

---

## B. MVP vs Post-MVP

### MVP Modules (build these first — this is a complete, demoable backend)

| Module | Why MVP |
|--------|---------|
| Auth | Core gate — nothing works without login |
| Users | Profile + admin user management |
| Venues | Events need a physical location |
| Seats | Venues need seats to sell |
| Events | The product being sold |
| Reservations | The hardest and most impressive module — seat locking, concurrency |
| Payments (mock) | Completes the booking flow end-to-end |
| Tickets | The deliverable — proves the flow works |

### Post-MVP Enhancements

| Module | Why post-MVP |
|--------|-------------|
| Refunds | Important but not needed for the happy path |
| Waitlist | Impressive feature, but depends on refunds to trigger |
| Promo Codes | Nice-to-have, doesn't affect core flow |
| Notifications (polished) | MVP uses console/basic logging; polish with templates later |
| Admin Analytics | Read-only dashboards — can be added independently |
| Advanced Audit Filtering | Audit writes are MVP; the query UI is post-MVP |
| Ticket PDF generation | MVP returns ticket data; PDF gen is a background job enhancement |

### Why this split?
The MVP gives you a **complete booking flow** you can demo end-to-end: register → login → browse events → reserve seats → pay → get tickets. Every module in the MVP has meaningful backend depth. Post-MVP features enhance the story but aren't needed to prove competence.

---

## C. State Transitions

### Event
```
DRAFT ──────► PUBLISHED ──────► SOLD_OUT ──────► COMPLETED
  │               │                                   │
  │               ├──────────► CANCELLED ◄────────────┘
  │               │
  └───────► CANCELLED
```
| From | To | Trigger |
|------|----|---------|
| DRAFT | PUBLISHED | Admin publishes event |
| DRAFT | CANCELLED | Admin cancels before publish |
| PUBLISHED | SOLD_OUT | Last available seat is sold |
| PUBLISHED | CANCELLED | Admin cancels (triggers refund/cancel cascade) |
| PUBLISHED | COMPLETED | Event date passes (background job or manual) |
| SOLD_OUT | COMPLETED | Event date passes |
| SOLD_OUT | PUBLISHED | Seats freed by refund/cancellation |
| SOLD_OUT | CANCELLED | Admin cancels |
| COMPLETED | — | Terminal state |
| CANCELLED | — | Terminal state |

### Reservation
```
PENDING ──────► CONFIRMED ──────► (terminal)
  │
  ├──────► EXPIRED (timer)
  │
  └──────► CANCELLED (user or system)
```
| From | To | Trigger |
|------|----|---------|
| PENDING | CONFIRMED | Payment completed successfully |
| PENDING | EXPIRED | Reservation TTL expires (BullMQ delayed job) |
| PENDING | CANCELLED | User cancels, or event cancelled |
| CONFIRMED | — | Terminal (refunds handled on the ticket/payment level) |
| EXPIRED | — | Terminal |
| CANCELLED | — | Terminal |

### Payment
```
PENDING ──────► PROCESSING ──────► COMPLETED
                    │
                    └──────► FAILED
```
| From | To | Trigger |
|------|----|---------|
| PENDING | PROCESSING | Payment submitted to provider |
| PROCESSING | COMPLETED | Webhook confirms success |
| PROCESSING | FAILED | Webhook confirms failure |
| COMPLETED | REFUNDED | Refund processed (post-MVP) |
| FAILED | — | Terminal (user can create a new payment) |

### Ticket
```
ACTIVE ──────► USED
  │
  ├──────► CANCELLED (event cancelled)
  │
  └──────► REFUNDED (refund processed)
```
| From | To | Trigger |
|------|----|---------|
| ACTIVE | USED | Validated at venue entry |
| ACTIVE | CANCELLED | Event cancelled |
| ACTIVE | REFUNDED | Refund approved and processed |
| USED | — | Terminal |
| CANCELLED | — | Terminal |
| REFUNDED | — | Terminal |

### Refund (post-MVP)
```
REQUESTED ──────► APPROVED ──────► PROCESSED
                     │
                     └──► REJECTED
```
| From | To | Trigger |
|------|----|---------|
| REQUESTED | APPROVED | Admin approves |
| REQUESTED | REJECTED | Admin rejects |
| APPROVED | PROCESSED | Payment provider confirms refund |

### Waitlist Entry (post-MVP)
```
WAITING ──────► NOTIFIED ──────► FULFILLED
                   │
                   └──────► EXPIRED (claim window expired)
```
| From | To | Trigger |
|------|----|---------|
| WAITING | NOTIFIED | Seats freed, user is next in line |
| NOTIFIED | FULFILLED | User completes reservation within claim window |
| NOTIFIED | EXPIRED | Claim window expires |
| WAITING | CANCELLED | User leaves waitlist |

---

## D. Revised API Adjustments

### Refresh Token Flow (revised)
The refresh token is now structured as: `tokenId.secretPart`
- DB stores: `{ id: tokenId, secretHash: hash(secretPart), familyId, ... }`
- On refresh: parse tokenId from token → lookup by PK → bcrypt.compare secretPart
- No more scanning all tokens for a user.

Endpoints unchanged, but internal logic is cleaner.

### Ticket Validation (revised)
```
OLD:  POST /tickets/:id/validate     (requires knowing internal UUID)
NEW:  POST /tickets/validate          (body: { qrPayload } or { ticketNumber })
```
Staff at the venue scans a QR code or types a ticket number. The backend:
1. Parses the QR payload (or looks up by ticket number)
2. Verifies HMAC signature (for QR)
3. Checks ticket status (ACTIVE → USED)
4. Checks event date (must be today ± buffer)
5. Returns validation result with seat info

### Event Cancellation (clarified)
`DELETE /events/:id` now:
- Sets event status to CANCELLED
- All PENDING reservations → CANCELLED, seats released, Redis locks cleared
- All CONFIRMED reservations' tickets → CANCELLED
- Corresponding payments enter the refund flow (post-MVP) or are flagged
- Waitlist entries → CANCELLED
- Event is no longer bookable

### Denormalized Counters (clarified)
**MVP approach:** Compute `available_seats` via query: `COUNT(*) FROM event_seats WHERE event_id = :id AND status = 'AVAILABLE'`. This is correct and fast with the `idx_event_seats_event_status` index.

**Post-MVP optimization:** Add `available_seats` column on `events`, maintained atomically within the same transactions that change seat status.

---

## E. Updated Build Order

```
1.  Project initialization (NestJS scaffold, dependencies)
2.  Config module (env, typed config factories)
3.  Database module (TypeORM, data source, initial migration)
4.  Common layer (guards, decorators, filters, interceptors, pipes, DTOs)
5.  Auth module (register, login, refresh, logout, verify email, reset password)
6.  Users module (profile, admin CRUD)
7.  Venues module (CRUD)
8.  Seats module (bulk create, list)
9.  Events module (CRUD, listing, event_seats generation)
10. BullMQ / Jobs setup (queue infrastructure)
11. Reservations module (seat locking, reservation, expiration)
12. Payments module (mock provider, webhook, payment flow)
13. Tickets module (issuance, listing, validation)
14. Swagger setup + health check
15. Docker Compose (app + postgres + redis)
16. Testing (unit + integration for critical flows)
```

---

## F. Implementation begins below. See source files in `ticketvault/` directory.

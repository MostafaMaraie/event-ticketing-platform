# Phase 2: Detailed Module Architecture — TicketVault

This document is the **blueprint** for every module in the system. Each module is specified to
the level where implementation becomes mechanical. Read this before writing any code.

---

## Table of Contents

1. [Auth Module](#1-auth-module)
2. [Users Module](#2-users-module)
3. [Events Module](#3-events-module)
4. [Venues Module](#4-venues-module)
5. [Seats Module](#5-seats-module)
6. [Reservations Module](#6-reservations-module)
7. [Payments Module](#7-payments-module)
8. [Tickets Module](#8-tickets-module)
9. [Refunds Module](#9-refunds-module)
10. [Waitlist Module](#10-waitlist-module)
11. [Notifications Module](#11-notifications-module)
12. [Admin / Analytics Module](#12-admin--analytics-module)
13. [Promo Codes Module](#13-promo-codes-module)
14. [Audit Log Module](#14-audit-log-module)
15. [Module Dependency Graph](#15-module-dependency-graph)
16. [Cross-Cutting Concerns](#16-cross-cutting-concerns)

---

## 1. Auth Module

### Purpose
Single entry point for all identity operations: registration, login, token lifecycle, email
verification, and password recovery. No other module touches password hashing or JWT issuance.

### Main Responsibilities
- Register new users (hash password, generate email verification token, enqueue welcome email)
- Authenticate users and issue JWT access token (short-lived) + refresh token (long-lived, stored in DB)
- Rotate refresh tokens with theft detection (token family model)
- Revoke refresh tokens on logout (single token or whole family)
- Handle email verification flow
- Handle forgot-password / reset-password flow
- Expose `GET /me` (current user from JWT)

### Entities

#### `RefreshToken`
```
id              uuid        PK
user_id         uuid        FK → users.id, ON DELETE CASCADE
token_hash      varchar     bcrypt hash of the raw refresh token
family_id       uuid        groups all rotated tokens from one login session
is_revoked      boolean     default false
expires_at      timestamp
created_at      timestamp
replaced_by_id  uuid        FK → refresh_tokens.id (self-ref, nullable)
```

**Why hash the refresh token?** If the DB is compromised, raw tokens are not exposed.
The attacker can't forge sessions from a DB dump alone.

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/auth/register` | Public | — | Register user |
| POST | `/auth/login` | Public | — | Login, returns tokens |
| POST | `/auth/refresh` | Public* | — | Rotate refresh token |
| POST | `/auth/logout` | JWT | Any | Revoke refresh token |
| POST | `/auth/verify-email` | Public | — | Verify email via token |
| POST | `/auth/forgot-password` | Public | — | Send reset email |
| POST | `/auth/reset-password` | Public | — | Reset password with token |
| GET | `/auth/me` | JWT | Any | Current user profile |

*`/auth/refresh` accepts the refresh token in the request body, not the expired access token.

### Service Logic (Pseudocode)

#### `register(dto)`
```
1. Check email uniqueness → 409 Conflict if exists
2. Hash password with bcrypt (12 rounds)
3. Generate crypto-random email verification token (32 bytes hex)
4. Create user entity: { ...dto, passwordHash, isVerified: false, verifyToken, role: USER }
5. Save to DB
6. Enqueue job: SEND_EMAIL { type: 'verification', to: email, token: verifyToken }
7. Return { message: 'Registration successful. Check your email.' }
   ↳ Do NOT return user object (prevents data leak of unverified accounts)
```

#### `login(dto)`
```
1. Find user by email → 401 if not found (use generic "Invalid credentials" message)
2. Compare password with bcrypt → 401 if mismatch
3. Check user.isVerified → 403 "Please verify your email" if false
4. Generate access token: JWT { sub: user.id, email, role }, expires 15m
5. Generate refresh token: crypto.randomBytes(64).toString('hex')
6. Hash refresh token with bcrypt
7. Create new token family: familyId = uuid()
8. Save RefreshToken { tokenHash, familyId, userId, expiresAt: now + 7d }
9. Log audit: USER_LOGIN
10. Return { accessToken, refreshToken, expiresIn: 900 }
```

#### `refresh(dto)`
```
1. Find all RefreshToken records in DB (we can't query by hash directly)
   → Instead: Pass the raw token + userId (from token payload or body)
   → BETTER APPROACH: Encode userId in the refresh token payload:
     refreshToken = base64(userId:randomPart)
     Parse userId from token, then find tokens for that user
2. For each candidate token for that user, bcrypt.compare(rawToken, candidate.tokenHash)
3. If no match → 401
4. If match found but is_revoked = true:
   → THEFT DETECTED: someone replayed an old token
   → Revoke ALL tokens in this family_id
   → Return 401 "Session compromised. Please re-login."
5. If match found and NOT revoked:
   a. Mark current token as revoked
   b. Generate new refresh token (same family_id)
   c. Save new RefreshToken { tokenHash: newHash, familyId: same, replacedById: old.id }
   d. Set old.replaced_by_id = new.id
   e. Generate new access token
   f. Return { accessToken, refreshToken, expiresIn: 900 }
```

#### `verifyEmail(dto)`
```
1. Find user by verifyToken → 400 "Invalid or expired token"
2. Set user.isVerified = true, user.verifyToken = null
3. Log audit: EMAIL_VERIFIED
4. Return { message: 'Email verified successfully' }
```

#### `forgotPassword(dto)`
```
1. Find user by email
2. If not found → STILL return 200 (prevent email enumeration)
3. Generate resetToken = crypto.randomBytes(32).toString('hex')
4. Hash it: resetTokenHash = sha256(resetToken)   ← not bcrypt, needs exact-match lookup
5. Set user.resetToken = resetTokenHash, user.resetExpires = now + 1 hour
6. Enqueue job: SEND_EMAIL { type: 'password-reset', to: email, token: resetToken }
7. Return { message: 'If that email exists, a reset link has been sent.' }
```

#### `resetPassword(dto)`
```
1. Hash the provided token: sha256(dto.token)
2. Find user by resetToken = hash AND resetExpires > now
3. If not found → 400 "Invalid or expired reset token"
4. Hash new password with bcrypt
5. Update user: passwordHash = newHash, resetToken = null, resetExpires = null
6. Revoke ALL refresh tokens for this user (force re-login everywhere)
7. Log audit: PASSWORD_RESET
8. Return { message: 'Password reset successful. Please log in.' }
```

### Security Concerns

| Threat | Mitigation |
|--------|------------|
| Brute-force login | Rate limit: 5 attempts per email per 15 minutes (Redis counter) |
| Credential stuffing | Generic error messages ("Invalid credentials"), no email enumeration |
| Refresh token theft | Token family rotation detection; revoke entire family on reuse |
| DB compromise | Refresh tokens hashed with bcrypt; passwords hashed with bcrypt |
| XSS token theft | Refresh token transmitted in body (not cookie) — but educate frontend to store in `httpOnly` cookie in production |
| Timing attacks | Use `bcrypt.compare` (constant-time) for password and token checks |
| Token replay | Each refresh token can only be used once (rotation) |

### Validation Rules (DTOs)

#### `RegisterDto`
```typescript
email:      @IsEmail(), @Transform(lowercase + trim)
password:   @IsString(), @MinLength(8), @MaxLength(128),
            @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/) → "At least one uppercase, lowercase, digit"
firstName:  @IsString(), @MinLength(1), @MaxLength(50), @Transform(trim)
lastName:   @IsString(), @MinLength(1), @MaxLength(50), @Transform(trim)
```

#### `LoginDto`
```typescript
email:      @IsEmail(), @Transform(lowercase + trim)
password:   @IsString(), @IsNotEmpty()
```

#### `RefreshTokenDto`
```typescript
refreshToken: @IsString(), @IsNotEmpty()
```

#### `ForgotPasswordDto`
```typescript
email:      @IsEmail(), @Transform(lowercase + trim)
```

#### `ResetPasswordDto`
```typescript
token:       @IsString(), @IsNotEmpty()
newPassword: same rules as RegisterDto.password
```

#### `VerifyEmailDto`
```typescript
token:      @IsString(), @IsNotEmpty()
```

---

## 2. Users Module

### Purpose
CRUD operations on user accounts. Separated from Auth because Auth handles *identity*
(login/tokens) while Users handles *profile data* and *admin user management*.

### Main Responsibilities
- User profile retrieval and update (self)
- Admin: list, view, update roles, soft-delete/ban users
- Expose user entity to other modules (via `UsersService`)

### Entities

#### `User`
```
id              uuid        PK, generated
email           varchar     UNIQUE, NOT NULL
password_hash   varchar     NOT NULL
first_name      varchar(50) NOT NULL
last_name       varchar(50) NOT NULL
role            enum        'USER' | 'ADMIN' | 'SUPER_ADMIN', default 'USER'
is_verified     boolean     default false
verify_token    varchar     nullable
reset_token     varchar     nullable (sha256 hash)
reset_expires   timestamp   nullable
is_active       boolean     default true (soft-delete flag)
created_at      timestamp   default now()
updated_at      timestamp   auto-updated
```

**Design note:** `password_hash`, `verify_token`, `reset_token`, `reset_expires` are **never**
returned in API responses. The entity uses `@Exclude()` from `class-transformer`, and the
controller applies `ClassSerializerInterceptor`.

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| PATCH | `/users/me` | JWT | Any | Update own profile (name only) |
| GET | `/users` | JWT | ADMIN | List users (paginated, filterable) |
| GET | `/users/:id` | JWT | ADMIN | Get user details |
| PATCH | `/users/:id` | JWT | ADMIN | Update user (role, isActive) |
| DELETE | `/users/:id` | JWT | SUPER_ADMIN | Soft-delete user |

### Service Logic

#### `findAll(query)`
```
1. Build QueryBuilder with pagination (page, limit)
2. Apply optional filters: role, isActive, search (ILIKE on email/name)
3. Apply sorting: createdAt DESC (default), or by name/email
4. Return { data: users[], meta: { total, page, limit, totalPages } }
```

#### `updateProfile(userId, dto)`
```
1. Find user by id → 404 if not found
2. Update allowed fields only (firstName, lastName)
   ↳ User CANNOT change their own email or role
3. Save and return updated user (serialized, no sensitive fields)
```

#### `adminUpdate(userId, dto, adminId)`
```
1. Find user by id → 404
2. Prevent self-demotion: if userId === adminId and dto.role is lower → 400
3. Prevent ADMIN from promoting to SUPER_ADMIN (only SUPER_ADMIN can do that)
4. Update role and/or isActive
5. If deactivated: revoke all refresh tokens for that user
6. Log audit: USER_UPDATED with old/new values
7. Return updated user
```

#### `softDelete(userId, adminId)`
```
1. Find user by id → 404
2. Prevent self-deletion
3. Set isActive = false
4. Revoke all refresh tokens
5. Log audit: USER_DELETED
```

### Security Concerns

| Concern | Handling |
|---------|----------|
| Privilege escalation | ADMIN cannot create SUPER_ADMIN; validated in service |
| IDOR | Users can only PATCH `/users/me`; `/users/:id` requires ADMIN role |
| Data leak | `@Exclude()` on sensitive fields; `ClassSerializerInterceptor` on controller |
| Self-destruction | Admin cannot deactivate or demote themselves |

### Validation Rules

#### `UpdateProfileDto`
```typescript
firstName:  @IsOptional(), @IsString(), @MinLength(1), @MaxLength(50)
lastName:   @IsOptional(), @IsString(), @MinLength(1), @MaxLength(50)
```

#### `AdminUpdateUserDto`
```typescript
role:       @IsOptional(), @IsEnum(UserRole)
isActive:   @IsOptional(), @IsBoolean()
```

#### `QueryUsersDto` (extends PaginationDto)
```typescript
search:     @IsOptional(), @IsString(), @MaxLength(100)
role:       @IsOptional(), @IsEnum(UserRole)
isActive:   @IsOptional(), @Transform(toBoolean)
sortBy:     @IsOptional(), @IsIn(['createdAt', 'email', 'firstName'])
sortOrder:  @IsOptional(), @IsIn(['ASC', 'DESC'])
```

---

## 3. Events Module

### Purpose
Central domain module. Events represent bookable occurrences (concerts, conferences, sports)
linked to venues. The events module owns event lifecycle (DRAFT → PUBLISHED → SOLD_OUT → COMPLETED → CANCELLED).

### Main Responsibilities
- CRUD for events (admin only for create/update/delete)
- Public event listing with search, pagination, filtering, sorting
- Event detail view with availability summary
- Cache management for event queries
- Event lifecycle state machine
- Link event to venue and auto-generate `event_seats`

### Entities

#### `Event`
```
id              uuid        PK
title           varchar(200) NOT NULL
description     text        NOT NULL
category        enum        'CONCERT' | 'SPORTS' | 'THEATER' | 'CONFERENCE' | 'OTHER'
date_time       timestamp   NOT NULL (event start time)
end_time        timestamp   nullable (for multi-hour events)
venue_id        uuid        FK → venues.id
created_by      uuid        FK → users.id (the admin who created it)
base_price      decimal(10,2) NOT NULL
status          enum        'DRAFT' | 'PUBLISHED' | 'SOLD_OUT' | 'COMPLETED' | 'CANCELLED'
image_url       varchar     nullable
total_seats     int         computed/cached: total event_seats count
available_seats int         computed/cached: event_seats WHERE status = AVAILABLE
created_at      timestamp
updated_at      timestamp
```

**`total_seats` / `available_seats`**: These are denormalized counters maintained via triggers
or application logic. Avoids COUNT(*) on every listing query. Updated when event_seats change
status.

#### `EventSeat` (join table, owned by this module logically)
```
id              uuid        PK
event_id        uuid        FK → events.id, ON DELETE CASCADE
seat_id         uuid        FK → seats.id
status          enum        'AVAILABLE' | 'LOCKED' | 'SOLD'
price           decimal(10,2)  computed: event.base_price * seat.price_multiplier
version         int         default 0 (optimistic lock column)
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/events` | JWT | ADMIN | Create event + generate event_seats |
| GET | `/events` | Public | — | List events (paginated, filterable, cached) |
| GET | `/events/:id` | Public | — | Event details + availability summary |
| PATCH | `/events/:id` | JWT | ADMIN | Update event |
| DELETE | `/events/:id` | JWT | ADMIN | Cancel event (set status CANCELLED) |
| GET | `/events/:id/seats` | Public | — | Full seat map with per-seat status |
| GET | `/events/:id/analytics` | JWT | ADMIN | Revenue, booking rate, etc. |

### Service Logic

#### `create(dto, adminId)`
```
1. Validate venue exists → 404
2. Validate date_time is in the future → 400
3. Create Event entity with status = DRAFT
4. Fetch all active seats for the venue
5. Bulk-insert EventSeat rows:
   for each seat:
     price = dto.basePrice * seat.priceMultiplier
     status = AVAILABLE
   → Use queryBuilder.insert().values(eventSeats).execute() for batch performance
6. Set event.totalSeats = count of generated event_seats
7. Set event.availableSeats = same (all available at creation)
8. Save event
9. Log audit: EVENT_CREATED
10. Return event with venue info
```

**Why generate event_seats at creation time?** This "materializes" the seat inventory for
this specific event. It allows per-event pricing, per-event availability, and independent
status tracking. Without this, you'd need complex joins on every seat availability check.

#### `findAll(query)`
```
1. Build cache key: events:list:{hash(query params)}
2. Check Redis cache → return if hit
3. QueryBuilder:
   - Filter by: status (default: PUBLISHED), category, dateRange, city (via venue join), priceRange
   - Search: ILIKE on title
   - Sort by: dateTime ASC (default), basePrice, title
   - Pagination: page + limit (max 50)
4. LEFT JOIN venue for city/name
5. SELECT only needed columns (no full descriptions in list view)
6. Execute query → { data, total }
7. Cache result in Redis with TTL 30s
8. Return paginated result
```

#### `findOne(id)`
```
1. Cache key: events:detail:{id}
2. Check Redis → return if hit
3. Find event with relations: venue (+ venue.seats for layout), createdBy (name only)
4. Compute: availableSeats = COUNT(event_seats WHERE status = AVAILABLE)
   ↳ Or use the denormalized counter if we're maintaining it
5. Cache with TTL 5m
6. Return event detail
```

#### `update(id, dto, adminId)`
```
1. Find event → 404
2. Validate state transitions:
   - DRAFT → PUBLISHED (allowed)
   - PUBLISHED → CANCELLED (allowed)
   - CANCELLED → anything (not allowed)
   - COMPLETED → anything (not allowed)
3. If changing venue → only allowed if DRAFT and no reservations exist
4. Update fields
5. Invalidate cache: delete events:detail:{id}, delete events:list:*
6. Log audit: EVENT_UPDATED with old/new values
7. Return updated event
```

#### `cancel(id, adminId)`
```
1. Find event → 404
2. Only allowed if status is DRAFT or PUBLISHED
3. Set status = CANCELLED
4. Cancel all PENDING reservations for this event (cascade):
   - Release Redis locks for locked seats
   - Set event_seats back to AVAILABLE (or leave as-is since event is cancelled)
   - Enqueue refund jobs for CONFIRMED reservations with payments
5. Notify all waitlisted users: event cancelled
6. Invalidate cache
7. Log audit: EVENT_CANCELLED
```

### Cache Strategy

| Key | TTL | Invalidation |
|-----|-----|-------------|
| `events:list:{queryHash}` | 30s | On any event create/update/delete: flush `events:list:*` |
| `events:detail:{eventId}` | 5min | On event update/delete: delete specific key |
| `events:{eventId}:seats` | 10s | On seat status change: delete key |

**Why short TTLs?** Seat availability changes frequently during high-demand sales. A 10s stale
window is acceptable; longer risks showing "available" for a sold seat.

### Security Concerns

| Concern | Handling |
|---------|----------|
| Unauthorized event creation | ADMIN role required for CUD operations |
| SQL injection in search | TypeORM parameterized queries; never interpolate user input |
| Data leak in listings | Select only public fields; never expose created_by details to non-admins |
| Cache poisoning | Cache keys derived from validated/sanitized query params only |

### Validation Rules

#### `CreateEventDto`
```typescript
title:       @IsString(), @MinLength(3), @MaxLength(200)
description: @IsString(), @MinLength(10), @MaxLength(5000)
category:    @IsEnum(EventCategory)
dateTime:    @IsDateString(), @IsAfterNow() (custom validator)
endTime:     @IsOptional(), @IsDateString(), @IsAfterField('dateTime')
venueId:     @IsUUID()
basePrice:   @IsNumber({ maxDecimalPlaces: 2 }), @Min(0), @Max(99999.99)
imageUrl:    @IsOptional(), @IsUrl()
```

#### `UpdateEventDto`
```typescript
// PartialType(CreateEventDto) MINUS venueId (can't change venue after creation easily)
status:      @IsOptional(), @IsEnum(EventStatus) — additional guard in service for transitions
```

#### `QueryEventsDto` (extends PaginationDto)
```typescript
search:      @IsOptional(), @IsString(), @MaxLength(100)
category:    @IsOptional(), @IsEnum(EventCategory)
status:      @IsOptional(), @IsEnum(EventStatus), default 'PUBLISHED'
dateFrom:    @IsOptional(), @IsDateString()
dateTo:      @IsOptional(), @IsDateString()
priceMin:    @IsOptional(), @IsNumber(), @Min(0)
priceMax:    @IsOptional(), @IsNumber(), @Min(0)
city:        @IsOptional(), @IsString(), @MaxLength(100)
sortBy:      @IsOptional(), @IsIn(['dateTime', 'basePrice', 'title', 'createdAt'])
sortOrder:   @IsOptional(), @IsIn(['ASC', 'DESC'])
```

---

## 4. Venues Module

### Purpose
Manages physical locations where events are held. Defines the seat layout template that gets
cloned into `event_seats` for each event.

### Main Responsibilities
- CRUD for venues (admin only)
- Define venue metadata (name, address, city, capacity)
- Store optional seat map JSON (for frontend rendering of the layout)
- Serve as the template for seat generation

### Entities

#### `Venue`
```
id              uuid        PK
name            varchar(200) NOT NULL
address         varchar(500) NOT NULL
city            varchar(100) NOT NULL
state           varchar(100) nullable
country         varchar(100) default 'Canada'
capacity        int         NOT NULL (total physical capacity)
seat_map_config jsonb       nullable (optional layout config for frontend rendering)
is_active       boolean     default true
created_at      timestamp
updated_at      timestamp
```

**`seat_map_config`**: A flexible JSONB field that can store section layout info for frontend
rendering (e.g., `{ "sections": [{ "name": "Orchestra", "rows": 20, "seatsPerRow": 30 }] }`).
This is NOT the source of truth for seats — the `seats` table is. This is a rendering hint.

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/venues` | JWT | ADMIN | Create venue |
| GET | `/venues` | JWT | ADMIN | List venues (paginated) |
| GET | `/venues/:id` | JWT | ADMIN | Venue details + seat summary |
| PATCH | `/venues/:id` | JWT | ADMIN | Update venue |
| DELETE | `/venues/:id` | JWT | ADMIN | Delete (only if no future events) |

### Service Logic

#### `create(dto)`
```
1. Create venue entity
2. Save
3. Log audit: VENUE_CREATED
4. Return venue
```

#### `delete(id)`
```
1. Find venue → 404
2. Check: any events with this venue where status IN (DRAFT, PUBLISHED) and dateTime > now?
   → If yes: 409 "Cannot delete venue with upcoming events"
3. Set isActive = false (soft delete)
4. Log audit: VENUE_DELETED
```

### Security Concerns

| Concern | Handling |
|---------|----------|
| Unauthorized access | All endpoints require ADMIN role |
| Deleting venue with active events | Service checks for future events before deletion |
| XSS in seat_map_config | JSONB is stored as data, never rendered as HTML server-side |

### Validation Rules

#### `CreateVenueDto`
```typescript
name:          @IsString(), @MinLength(2), @MaxLength(200)
address:       @IsString(), @MinLength(5), @MaxLength(500)
city:          @IsString(), @MinLength(2), @MaxLength(100)
state:         @IsOptional(), @IsString(), @MaxLength(100)
country:       @IsOptional(), @IsString(), @MaxLength(100)
capacity:      @IsInt(), @Min(1), @Max(200000)
seatMapConfig: @IsOptional(), @IsObject()
```

---

## 5. Seats Module

### Purpose
Manages individual physical seats within a venue. These are the "template" seats that get
cloned into `event_seats` per event.

### Main Responsibilities
- Bulk-create seats for a venue (admin)
- List seats per venue
- Update individual seat properties
- Define seat tiers and pricing multipliers

### Entities

#### `Seat`
```
id                uuid        PK
venue_id          uuid        FK → venues.id, ON DELETE CASCADE
section           varchar(50) NOT NULL (e.g., 'Orchestra', 'Balcony', 'GA')
row               varchar(10) NOT NULL (e.g., 'A', 'B', 'AA')
number            int         NOT NULL (seat number within the row)
tier              enum        'VIP' | 'PREMIUM' | 'STANDARD' | 'ECONOMY'
price_multiplier  decimal(3,2) NOT NULL (e.g., 2.00 for VIP, 1.00 for standard)
is_active         boolean     default true
created_at        timestamp

UNIQUE(venue_id, section, row, number) — no duplicate physical seats
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/venues/:venueId/seats/bulk` | JWT | ADMIN | Bulk-create seats |
| GET | `/venues/:venueId/seats` | JWT | ADMIN | List all seats for venue |
| PATCH | `/seats/:id` | JWT | ADMIN | Update seat (tier, multiplier, active) |

### Service Logic

#### `bulkCreate(venueId, dto)`
```
1. Validate venue exists → 404
2. Parse dto.seats array (could be 1000+ seats)
3. Validate: no duplicate (section, row, number) within the batch
4. Validate: no conflict with existing seats in DB for this venue
   → Query existing seats, check for overlaps
5. Bulk-insert using queryBuilder for performance (not individual saves)
6. Update venue.capacity = count of active seats
7. Log audit: SEATS_CREATED { venueId, count }
8. Return { created: count }
```

#### `BulkCreateSeatsDto`
```typescript
seats: @IsArray(), @ArrayMinSize(1), @ArrayMaxSize(10000), @ValidateNested({ each: true })
  → each element:
    section:         @IsString(), @MaxLength(50)
    row:             @IsString(), @MaxLength(10)
    number:          @IsInt(), @Min(1)
    tier:            @IsEnum(SeatTier)
    priceMultiplier: @IsNumber({ maxDecimalPlaces: 2 }), @Min(0.01), @Max(10.00)
```

**Batch convenience alternative**: Accept a "range" definition instead of individual seats:
```typescript
// CreateSeatRangeDto — generates seats automatically
section:         'Orchestra'
rows:            ['A', 'B', 'C', ..., 'T']    // 20 rows
seatsPerRow:     30
tier:            'PREMIUM'
priceMultiplier: 1.50
// → generates 600 seats automatically
```

This is much more practical for large venues. The service expands the ranges and bulk-inserts.

### Security Concerns

| Concern | Handling |
|---------|----------|
| Bulk creation abuse | ArrayMaxSize(10000) limit per request; ADMIN only |
| Modifying seats with active events | If an event is using this seat → warn or block deactivation |

---

## 6. Reservations Module

### Purpose
**The most complex module in the system.** Handles the critical booking flow: selecting seats,
locking them temporarily, creating a reservation with a countdown timer, and managing
expiration.

### Main Responsibilities
- Create reservations (lock multiple seats atomically)
- Enforce concurrency safety (Redis lock + DB row lock + version check)
- Start expiration timer via BullMQ delayed job
- Cancel reservations (user-initiated or system-initiated on expiry)
- Release seat locks on cancellation/expiry
- Apply promo codes during reservation
- List user's reservations

### Entities

#### `Reservation`
```
id              uuid        PK
user_id         uuid        FK → users.id
event_id        uuid        FK → events.id
status          enum        'PENDING' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED'
expires_at      timestamp   NOT NULL (typically created_at + 10 minutes)
total_amount    decimal(10,2) NOT NULL (sum of seat prices after discount)
promo_code_id   uuid        FK → promo_codes.id, nullable
discount_amount decimal(10,2) default 0
created_at      timestamp
updated_at      timestamp
```

#### `ReservationSeat`
```
id                      uuid        PK
reservation_id          uuid        FK → reservations.id, ON DELETE CASCADE
event_seat_id           uuid        FK → event_seats.id
price_at_reservation    decimal(10,2) NOT NULL (price snapshot)
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/reservations` | JWT | USER+ | Create reservation |
| GET | `/reservations` | JWT | USER+ | List my reservations |
| GET | `/reservations/:id` | JWT | USER+ | Reservation detail |
| DELETE | `/reservations/:id` | JWT | USER+ | Cancel reservation |

### Service Logic — THE CRITICAL FLOW

#### `create(dto, userId)` — Seat Reservation Flow
```
┌──────────────────────────────────────────────────────────────────────┐
│                    RESERVATION CREATION FLOW                         │
│                                                                      │
│  1. Validate inputs                                                  │
│     ├── Event exists and status = PUBLISHED                          │
│     ├── Event date is in the future                                  │
│     ├── All seatIds belong to this event                             │
│     └── User doesn't already have a PENDING reservation for event   │
│                                                                      │
│  2. Acquire Redis locks (fast path)                                  │
│     ├── For each seatId (sorted for consistency):                    │
│     │   SET seat:{eventSeatId}:lock {reservationId} NX EX 660       │
│     │   (660s = 11min, slightly longer than reservation TTL)         │
│     ├── If ANY lock fails:                                           │
│     │   → Release all already-acquired locks                         │
│     │   → Return 409 "One or more seats are no longer available"     │
│     └── All locks acquired → proceed                                 │
│                                                                      │
│  3. Database transaction (correctness guarantee)                     │
│     BEGIN                                                            │
│     ├── SELECT * FROM event_seats WHERE id IN (:ids)                 │
│     │   FOR UPDATE ORDER BY id                                       │
│     │   ↳ Row-level lock, sorted to prevent deadlocks               │
│     ├── Verify ALL seats have status = 'AVAILABLE'                   │
│     │   → If any are not: ROLLBACK, release Redis locks, 409        │
│     ├── UPDATE event_seats SET status = 'LOCKED',                    │
│     │   version = version + 1 WHERE id IN (:ids) AND status = 'AVAILABLE' │
│     │   → Check affected rows = expected count                       │
│     ├── Apply promo code (if provided):                              │
│     │   → Validate promo code is active and applicable               │
│     │   → Calculate discount                                         │
│     │   → Increment promo_codes.current_uses                         │
│     ├── Calculate total: SUM(seat prices) - discount                 │
│     ├── INSERT reservation                                           │
│     ├── INSERT reservation_seats (with price snapshots)              │
│     ├── UPDATE events SET available_seats = available_seats - N      │
│     COMMIT                                                           │
│                                                                      │
│  4. Enqueue expiration job                                           │
│     └── BullMQ: add('reservation-expiry', { reservationId },        │
│         { delay: 10 * 60 * 1000 })   // 10 min delay                │
│                                                                      │
│  5. Log audit: RESERVATION_CREATED                                   │
│                                                                      │
│  6. Return reservation with seat details and expiresAt               │
└──────────────────────────────────────────────────────────────────────┘
```

#### `cancel(reservationId, userId)`
```
1. Find reservation → 404
2. Verify reservation.userId === userId → 403
3. Only PENDING reservations can be cancelled → 400 if status != PENDING
4. Transaction:
   a. Set reservation.status = CANCELLED
   b. Get all reservation_seats → event_seat_ids
   c. UPDATE event_seats SET status = 'AVAILABLE', version = version + 1 WHERE id IN (:ids)
   d. UPDATE events SET available_seats = available_seats + N
5. Release Redis locks: DEL seat:{id}:lock for each seat
6. If promo code was used: decrement promo_codes.current_uses
7. Log audit: RESERVATION_CANCELLED
```

#### `expireReservation(reservationId)` — BullMQ Job Handler
```
1. Find reservation by id
2. If status !== 'PENDING' → job is no-op (idempotent: user already paid or cancelled)
3. Transaction:
   a. Set status = EXPIRED
   b. Release event_seats: status = AVAILABLE, version++
   c. Update event.available_seats
4. Release Redis locks
5. If promo was used: decrement current_uses
6. Emit event: 'seats.freed' { eventId, seatIds }
   ↳ Waitlist module listens for this to auto-promote
7. Log audit: RESERVATION_EXPIRED
```

### Concurrency Deep Dive

**Why three layers?**

| Layer | Purpose | Failure mode without it |
|-------|---------|------------------------|
| Redis SET NX | Fast rejection of double-booking (sub-ms) | Every conflicting request hits the DB |
| PostgreSQL FOR UPDATE | Correctness even if Redis is down/reset | Race condition in the DB |
| Version column check | Detects stale reads (defense in depth) | Extremely unlikely but possible edge case with partial lock contention |

**Deadlock prevention:** Always lock seats sorted by `event_seat_id` ascending. If TX-1 locks
seats [A, B, C] and TX-2 locks seats [B, C, D], without sorting both might lock B first and
deadlock. Sorted locking ensures consistent acquisition order.

### Security Concerns

| Concern | Handling |
|---------|----------|
| Reserving for another user | userId extracted from JWT, never from body |
| Seat inventory manipulation | event_seat_ids validated against event; can't reserve seats from different events |
| Reservation flooding | Rate limit: max 3 active PENDING reservations per user |
| Timer manipulation | expires_at set server-side, not from client input |

### Validation Rules

#### `CreateReservationDto`
```typescript
eventId:     @IsUUID()
seatIds:     @IsArray(), @ArrayMinSize(1), @ArrayMaxSize(10), @IsUUID('4', { each: true })
promoCode:   @IsOptional(), @IsString(), @MaxLength(50)
```

**ArrayMaxSize(10):** Prevents a single user from locking an entire section. Adjust per
business rules.

---

## 7. Payments Module

### Purpose
Processes payments for confirmed reservations. Implements a gateway-agnostic design with a
mock provider for development and a real Stripe integration path.

### Main Responsibilities
- Initiate payment for a PENDING reservation
- Ensure idempotent payment processing (idempotency keys)
- Handle webhook callbacks from payment provider
- Verify webhook signatures
- Trigger post-payment flow (confirm reservation → issue tickets → send email)
- Track payment status lifecycle

### Entities

#### `Payment`
```
id                  uuid        PK
reservation_id      uuid        FK → reservations.id, UNIQUE
user_id             uuid        FK → users.id
amount              decimal(10,2) NOT NULL
currency            varchar(3)  default 'CAD'
status              enum        'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REFUNDED'
provider            varchar(20) 'stripe' | 'mock'
provider_payment_id varchar     nullable (Stripe's pi_xxx or mock ID)
idempotency_key     varchar     UNIQUE NOT NULL
metadata            jsonb       nullable (additional provider data)
failure_reason      varchar     nullable
created_at          timestamp
updated_at          timestamp
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/payments` | JWT | USER+ | Initiate payment |
| GET | `/payments/:id` | JWT | USER+ | Check payment status |
| POST | `/payments/webhook` | Public* | — | Provider webhook callback |
| GET | `/payments/history` | JWT | USER+ | My payment history |

*Webhook is "public" (no JWT) but verified via HMAC signature from the payment provider.

### Service Logic

#### `initiatePayment(dto, userId)`
```
1. Find reservation by id → 404
2. Verify reservation.userId === userId → 403
3. Verify reservation.status === 'PENDING' → 400 "Reservation is not in payable state"
4. Verify reservation.expiresAt > now → 400 "Reservation has expired"
5. Check existing payment for this reservation:
   → If COMPLETED already exists → 409 "Already paid"
   → If PENDING/PROCESSING exists → return existing payment (idempotent)
6. Generate idempotency key: `pay_{reservationId}_{timestamp}` or use client-provided key
7. Create Payment entity:
   { reservationId, userId, amount: reservation.totalAmount, status: PENDING, idempotencyKey }
8. Call payment provider:
   → MockProvider: simulate async processing, create a mock provider ID
   → Stripe: create PaymentIntent, return client_secret for frontend
9. Update payment: status = PROCESSING, providerPaymentId = providerResult.id
10. Log audit: PAYMENT_INITIATED
11. Return { paymentId, status, providerData (clientSecret if Stripe) }
```

#### `handleWebhook(payload, signature)`
```
1. Verify webhook signature (HMAC-SHA256):
   expectedSignature = HMAC(webhookSecret, rawBody)
   → If mismatch: 401 "Invalid signature"
2. Parse event type:
   → 'payment.succeeded': process success
   → 'payment.failed': process failure
3. Find payment by providerPaymentId → 404 silently (log warning, return 200)
   ↳ Always return 200 to prevent provider from retrying on our app errors
4. IDEMPOTENCY CHECK: if payment.status already terminal (COMPLETED/FAILED) → return 200
5. Route to handler based on event type
```

#### `processPaymentSuccess(payment)` — The Post-Payment Orchestration
```
BEGIN TRANSACTION
  1. Update payment.status = COMPLETED
  2. Update reservation.status = CONFIRMED
  3. Get all reservation_seats → event_seat_ids
  4. UPDATE event_seats SET status = 'SOLD' WHERE id IN (:ids)
  5. For each reservation_seat:
     → Create Ticket entity:
       { ticketNumber: generateTicketNumber(), reservation, eventSeat, user,
         status: ACTIVE, qrCodeData: generateQRData(), issuedAt: now }
COMMIT

Post-commit (outside transaction, failures retried via jobs):
  6. Enqueue job: GENERATE_TICKET_PDF { ticketIds }
  7. Enqueue job: SEND_EMAIL { type: 'ticket-confirmation', userId, reservationId }
  8. Cancel the reservation expiry job (it's no longer needed)
  9. Log audit: PAYMENT_COMPLETED, TICKETS_ISSUED
```

#### `processPaymentFailure(payment)`
```
1. Update payment.status = FAILED, failureReason = webhookData.reason
2. Keep reservation in PENDING state (user can retry payment)
   ↳ Timer still running — if they don't retry before expiry, seats are released
3. Optionally: send email "Payment failed, please retry"
4. Log audit: PAYMENT_FAILED
```

### Payment Provider Abstraction

```typescript
// Interface for payment providers — enables swapping mock/stripe
interface PaymentProvider {
  createPayment(amount: number, currency: string, metadata: any): Promise<ProviderPaymentResult>;
  verifyWebhookSignature(payload: string, signature: string): boolean;
  refundPayment(providerPaymentId: string, amount: number): Promise<ProviderRefundResult>;
}

// MockPaymentProvider implements this for development
// StripePaymentProvider implements this for production
// Selected via config: PAYMENT_PROVIDER=mock|stripe
```

**Why a provider abstraction?** The entire app works offline with `mock`. In interviews, you
can say: "I designed a gateway-agnostic payment layer, so swapping from mock to Stripe to
PayPal requires zero changes in business logic."

### Security Concerns

| Concern | Handling |
|---------|----------|
| Webhook forgery | HMAC signature verification on every webhook |
| Double charge | Idempotency key prevents processing same payment twice |
| Tampered amount | Amount comes from reservation (server-side), never from client |
| Race: pay after expiry | Check expiresAt before processing; DB transaction ensures atomicity |
| Information disclosure | Webhook endpoint returns minimal info (just 200/400) |

### Validation Rules

#### `InitiatePaymentDto`
```typescript
reservationId:  @IsUUID()
idempotencyKey: @IsOptional(), @IsString(), @MaxLength(100)
```

**Why is idempotency key optional?** If not provided, we generate one server-side from the
reservationId. But clients CAN provide their own for retry safety.

---

## 8. Tickets Module

### Purpose
Manages the tickets issued after successful payment. Each ticket corresponds to one seat for
one event. Tickets are the "deliverables" — they have QR codes, PDFs, and validation status.

### Main Responsibilities
- Issue tickets on successful payment (called by Payments module)
- List user's tickets
- Download ticket PDF
- Validate ticket at venue entry (admin/staff)
- Generate QR code data
- Track ticket usage status

### Entities

#### `Ticket`
```
id              uuid        PK
ticket_number   varchar     UNIQUE (format: TV-YYYYMMDD-XXXX, e.g., TV-20260414-A3F2)
reservation_id  uuid        FK → reservations.id
event_seat_id   uuid        FK → event_seats.id
user_id         uuid        FK → users.id
status          enum        'ACTIVE' | 'USED' | 'CANCELLED' | 'REFUNDED'
qr_code_data    varchar     NOT NULL (unique string for QR scanning)
pdf_url         varchar     nullable (path to generated PDF)
issued_at       timestamp   NOT NULL
created_at      timestamp
```

**`ticket_number` format:** Human-readable, easy to reference in support conversations.
`TV-{date}-{4-char-hex}` gives uniqueness within a day.

**`qr_code_data`:** A signed payload: `HMAC(secret, ticketId:eventId:seatId)`. This prevents
QR code forgery — scanning an arbitrary string won't validate.

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| GET | `/tickets` | JWT | USER+ | List my tickets |
| GET | `/tickets/:id` | JWT | USER+ | Ticket detail |
| GET | `/tickets/:id/download` | JWT | USER+ | Download PDF |
| POST | `/tickets/:id/validate` | JWT | ADMIN | Validate ticket at venue |

### Service Logic

#### `issueTickets(reservation, eventSeats, userId)` — Called by Payments
```
Tickets are created in the same transaction as payment confirmation (see Payments module).
For each eventSeat in the reservation:
  1. Generate ticketNumber: TV-{YYYYMMDD}-{crypto.randomBytes(2).toString('hex').toUpperCase()}
     Retry up to 3 times if collision (astronomically unlikely)
  2. Generate qrCodeData: HMAC-SHA256(ticketSecret, `${ticketId}:${eventId}:${seatId}:${userId}`)
  3. Create Ticket: { ticketNumber, reservation, eventSeat, user, status: ACTIVE, qrCodeData, issuedAt: now }
```

#### `downloadPdf(ticketId, userId)`
```
1. Find ticket → 404
2. Verify ticket.userId === userId → 403
3. If pdf_url is null → 404 "PDF not generated yet" (or trigger generation)
4. Stream file from local storage (or S3 pre-signed URL in production)
```

#### `validate(ticketId)` — Admin/Staff at venue entrance
```
1. Find ticket by id or by qr_code_data
2. Verify qr_code_data integrity: re-compute HMAC and compare
3. Check ticket.status:
   → ACTIVE: mark as USED, return { valid: true, seat: 'Section A, Row 3, Seat 12' }
   → USED: return { valid: false, reason: 'Ticket already used' }
   → CANCELLED/REFUNDED: return { valid: false, reason: 'Ticket is cancelled' }
4. Check event date: event should be today (±some buffer)
5. Log audit: TICKET_VALIDATED
```

### Background Jobs

#### `generateTicketPdf(ticketIds)` — BullMQ Job
```
For each ticketId:
  1. Fetch ticket with event and seat details
  2. Render PDF using a template (pdfkit or puppeteer):
     - Event name, date, venue
     - Section, Row, Seat
     - Ticket number
     - QR code (rendered from qr_code_data)
  3. Save PDF to local storage: /storage/tickets/{ticketId}.pdf
  4. Update ticket.pdf_url = path
```

### Security Concerns

| Concern | Handling |
|---------|----------|
| Ticket forgery (QR) | QR contains HMAC signature; validated at scan time |
| Unauthorized download | userId check on every download |
| PDF path traversal | ticketId is a UUID — no user-controlled file paths |
| Ticket re-use | Status checked at validation; USED tickets rejected |

---

## 9. Refunds Module

### Purpose
Manages the refund lifecycle: user requests → admin reviews → system processes.
When a refund is approved, it triggers seat release, ticket cancellation, and optional
waitlist promotion.

### Main Responsibilities
- User: request refund for a ticket or entire reservation
- Admin: approve or reject refund requests
- Automatic: process approved refunds (reverse payment, cancel tickets, free seats)
- Emit seat-freed events for waitlist module

### Entities

#### `Refund`
```
id              uuid        PK
payment_id      uuid        FK → payments.id
ticket_id       uuid        FK → tickets.id, nullable (null = full reservation refund)
user_id         uuid        FK → users.id
amount          decimal(10,2) NOT NULL
reason          text        NOT NULL
status          enum        'REQUESTED' | 'APPROVED' | 'PROCESSED' | 'REJECTED'
admin_notes     text        nullable
processed_by    uuid        FK → users.id, nullable (the admin who handled it)
processed_at    timestamp   nullable
created_at      timestamp
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/refunds` | JWT | USER+ | Request refund |
| GET | `/refunds` | JWT | USER+ | List my refunds |
| GET | `/refunds/:id` | JWT | USER+ | Refund detail |
| GET | `/admin/refunds` | JWT | ADMIN | List all refund requests |
| PATCH | `/admin/refunds/:id` | JWT | ADMIN | Approve/reject refund |

### Service Logic

#### `requestRefund(dto, userId)`
```
1. Find ticket and its payment → 404
2. Verify ticket.userId === userId → 403
3. Verify ticket.status === 'ACTIVE' → 400 "Can only refund active tickets"
4. Check refund policy:
   → Event date must be > 24 hours from now (no last-minute refunds)
   → No existing refund request for this ticket with status REQUESTED or APPROVED
5. Calculate refund amount:
   → Full ticket price (or apply refund penalty, e.g., 10% fee — configurable)
6. Create Refund entity: { paymentId, ticketId, userId, amount, reason, status: REQUESTED }
7. Log audit: REFUND_REQUESTED
8. Return refund with status
```

#### `adminProcessRefund(refundId, dto, adminId)`
```
1. Find refund → 404
2. Verify status === 'REQUESTED' → 400 "Refund already processed"
3. If dto.action === 'APPROVE':
   a. Set refund.status = APPROVED
   b. Call processApprovedRefund(refund) — can be async via BullMQ
4. If dto.action === 'REJECT':
   a. Set refund.status = REJECTED
   b. Set refund.adminNotes = dto.notes
5. Set refund.processedBy = adminId, refund.processedAt = now
6. Log audit: REFUND_APPROVED or REFUND_REJECTED
```

#### `processApprovedRefund(refund)` — The Refund Orchestration
```
BEGIN TRANSACTION
  1. Call paymentProvider.refundPayment(payment.providerPaymentId, refund.amount)
     → If fails: set refund.status = REQUESTED (retry later), log error, return
  2. Set refund.status = PROCESSED
  3. Set ticket.status = REFUNDED
  4. Get event_seat_id from ticket
  5. UPDATE event_seats SET status = 'AVAILABLE', version = version + 1
     WHERE id = event_seat_id
  6. UPDATE events SET available_seats = available_seats + 1
  7. If all tickets in reservation are refunded:
     → Set reservation.status = CANCELLED
     → Set payment.status = REFUNDED
COMMIT

Post-commit:
  8. Release Redis lock: DEL seat:{eventSeatId}:lock
  9. Emit event: 'seats.freed' { eventId, seatIds: [event_seat_id] }
     → Triggers waitlist auto-promotion
  10. Enqueue job: SEND_EMAIL { type: 'refund-processed', userId }
  11. Log audit: REFUND_PROCESSED
```

### Security Concerns

| Concern | Handling |
|---------|----------|
| Refund fraud | Only ACTIVE tickets can be refunded; event must be >24h away |
| Double refund | Check for existing refund requests before creating |
| Unauthorized approvals | Only ADMIN role can approve/reject |
| Amount manipulation | Amount calculated server-side from ticket price, not user input |

### Validation Rules

#### `CreateRefundDto`
```typescript
ticketId:    @IsUUID()
reason:      @IsString(), @MinLength(10), @MaxLength(1000)
```

#### `ProcessRefundDto`
```typescript
action:      @IsIn(['APPROVE', 'REJECT'])
notes:       @IsOptional(), @IsString(), @MaxLength(1000)
```

---

## 10. Waitlist Module

### Purpose
Allows users to join a queue for sold-out events. When seats become available (via refunds or
cancellations), the system automatically notifies the next user in line.

### Main Responsibilities
- Join waitlist for an event (FIFO position assignment)
- Leave waitlist
- Auto-promote: on `seats.freed` event, notify next eligible user
- Time-limited claim window: notified user gets N minutes to book before the next person
- List user's waitlist entries

### Entities

#### `WaitlistEntry`
```
id              uuid        PK
user_id         uuid        FK → users.id
event_id        uuid        FK → events.id
seat_tier       varchar     nullable (preferred tier: 'VIP', 'PREMIUM', etc.)
quantity        int         NOT NULL, default 1
status          enum        'WAITING' | 'NOTIFIED' | 'EXPIRED' | 'FULFILLED'
position        int         NOT NULL (FIFO order)
notified_at     timestamp   nullable
expires_at      timestamp   nullable (claim deadline after notification)
created_at      timestamp

UNIQUE(user_id, event_id) — one entry per user per event
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/events/:eventId/waitlist` | JWT | USER+ | Join waitlist |
| GET | `/waitlist` | JWT | USER+ | List my entries |
| DELETE | `/waitlist/:id` | JWT | USER+ | Leave waitlist |

### Service Logic

#### `join(eventId, dto, userId)`
```
1. Find event → 404
2. Verify event.status = 'PUBLISHED' or 'SOLD_OUT' → 400 otherwise
3. Check user not already on waitlist for this event (UNIQUE constraint) → 409
4. Compute position:
   → SELECT MAX(position) FROM waitlist_entries WHERE event_id = :eventId AND status = 'WAITING'
   → newPosition = (maxPosition ?? 0) + 1
   → NOTE: Use a DB sequence or lock for strict FIFO in concurrent joins
5. Create entry: { userId, eventId, seatTier: dto.tier, quantity: dto.quantity,
   status: WAITING, position: newPosition }
6. Return { entry, position, estimatedWait: 'You are #N on the waitlist' }
```

#### `leave(entryId, userId)`
```
1. Find entry → 404
2. Verify entry.userId === userId → 403
3. Verify status === 'WAITING' → 400 "Can only leave while waiting"
4. Delete entry (hard delete — no need to keep waitlist history)
   ↳ Positions of later entries remain unchanged (gaps are okay for FIFO)
```

#### `onSeatsFreed(eventId, freedSeatIds)` — Event Listener
```
This is triggered by EventEmitter2 when refunds or cancellations free seats.

1. Find first WAITING entry for this event, ORDER BY position ASC
2. If no entries → nothing to do
3. For the first entry:
   a. Check if freed seats match preferred tier (if specified)
      → If not, skip to next entry that matches
   b. Set status = NOTIFIED, notifiedAt = now, expiresAt = now + 30 minutes
   c. Enqueue SEND_EMAIL { type: 'waitlist-available', userId, eventId, seats }
   d. Enqueue delayed BullMQ job: WAITLIST_EXPIRY { entryId }, delay: 30 min
4. If the notified user doesn't book within 30 min:
   → Expiry job fires → set status = EXPIRED
   → Re-run promotion for the next person (recursive/iterative)
5. If the notified user DOES book:
   → The reservation module sets the waitlist entry status to FULFILLED
```

### Important Design Detail: Connecting Reservation to Waitlist

When a reservation is created successfully, the reservation service checks:
```
Is there a NOTIFIED waitlist entry for this userId + eventId?
→ If yes: set entry.status = FULFILLED
```
This closes the loop cleanly.

### Security Concerns

| Concern | Handling |
|---------|----------|
| Waitlist manipulation | Position assigned server-side; users can't choose position |
| Waitlist spam | UNIQUE(userId, eventId) prevents multiple entries |
| Claim window abuse | 30-minute window is a hard deadline, enforced by BullMQ job |

### Validation Rules

#### `JoinWaitlistDto`
```typescript
seatTier:    @IsOptional(), @IsEnum(SeatTier)
quantity:    @IsOptional(), @IsInt(), @Min(1), @Max(10), default 1
```

---

## 11. Notifications Module

### Purpose
Centralized email/notification service. All outbound communication goes through this module.
Other modules never send emails directly — they enqueue jobs that this module processes.

### Main Responsibilities
- Email sending via SMTP (nodemailer)
- Template rendering (Handlebars)
- Retry logic (via BullMQ job retries)
- Template management for different notification types

### Architecture

This module is not a REST module — it has no controller. It is a **pure service** consumed by:
1. BullMQ job processors (primary usage path)
2. Other services for synchronous needs (rare)

```
Other Module → Enqueues Job → BullMQ → EmailProcessor → NotificationsService → SMTP
```

### Notification Types

| Type | Trigger | Template | Data |
|------|---------|----------|------|
| `welcome` | User registration | welcome.hbs | { firstName, verifyUrl } |
| `email-verification` | Registration | verify-email.hbs | { firstName, verifyUrl } |
| `password-reset` | Forgot password | password-reset.hbs | { firstName, resetUrl } |
| `ticket-confirmation` | Payment success | ticket-confirmation.hbs | { firstName, eventTitle, seats[], ticketNumbers[] } |
| `refund-processed` | Refund approved | refund-processed.hbs | { firstName, eventTitle, amount } |
| `waitlist-available` | Seats freed | waitlist-available.hbs | { firstName, eventTitle, claimDeadline } |
| `event-cancelled` | Event cancellation | event-cancelled.hbs | { firstName, eventTitle } |

### Service: `NotificationsService`

```typescript
class NotificationsService {
  // Main method — all emails route through here
  async sendEmail(to: string, type: NotificationType, data: Record<string, any>): Promise<void> {
    const template = this.loadTemplate(type);           // Load .hbs file
    const html = this.renderTemplate(template, data);    // Handlebars compile
    const subject = this.getSubject(type, data);         // Subject from type map
    await this.mailer.sendMail({ to, subject, html });   // nodemailer send
  }
}
```

### Config

```
MAIL_HOST=smtp.gmail.com       (or Mailtrap for dev)
MAIL_PORT=587
MAIL_USER=xxx
MAIL_PASS=xxx
MAIL_FROM=noreply@ticketvault.com
FRONTEND_URL=http://localhost:3000   (for building verify/reset links)
```

**Dev environment:** Use [Mailtrap](https://mailtrap.io) or [Ethereal](https://ethereal.email)
— SMTP services that catch all emails without delivering them. Perfect for development.

### Security Concerns

| Concern | Handling |
|---------|----------|
| Email injection | Template uses Handlebars auto-escaping; never raw-insert user content |
| Credential exposure | SMTP credentials in env vars, never in code |
| Spam | Emails only sent through authenticated job queue, never from user input directly |

---

## 12. Admin / Analytics Module

### Purpose
Admin-only endpoints for platform oversight: dashboard stats, revenue analytics, booking
analytics, event performance, and audit log viewing.

### Main Responsibilities
- Dashboard summary: total users, events, revenue, bookings
- Revenue analytics with time-series aggregation
- Booking analytics (conversion rate: reservations → payments)
- Event performance ranking
- Audit log viewer with filtering

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| GET | `/admin/dashboard` | JWT | ADMIN | High-level summary stats |
| GET | `/admin/analytics/revenue` | JWT | ADMIN | Revenue over time |
| GET | `/admin/analytics/bookings` | JWT | ADMIN | Booking stats |
| GET | `/admin/analytics/events` | JWT | ADMIN | Event performance |
| GET | `/admin/audit-logs` | JWT | ADMIN | Audit logs (paginated) |

### Service Logic

#### `getDashboard()`
```sql
-- All queries run in parallel (Promise.all)
1. Total users:       SELECT COUNT(*) FROM users WHERE is_active = true
2. Total events:      SELECT COUNT(*) FROM events WHERE status != 'CANCELLED'
3. Active events:     SELECT COUNT(*) FROM events WHERE status = 'PUBLISHED'
4. Total revenue:     SELECT SUM(amount) FROM payments WHERE status = 'COMPLETED'
5. Month revenue:     SELECT SUM(amount) FROM payments
                      WHERE status = 'COMPLETED' AND created_at >= first_of_month
6. Total bookings:    SELECT COUNT(*) FROM reservations WHERE status = 'CONFIRMED'
7. Pending refunds:   SELECT COUNT(*) FROM refunds WHERE status = 'REQUESTED'
8. Tickets issued:    SELECT COUNT(*) FROM tickets WHERE status = 'ACTIVE'

Return all stats in a single response object.
```

#### `getRevenueAnalytics(query)`
```sql
-- query params: granularity (day|week|month), dateFrom, dateTo, eventId
SELECT
  DATE_TRUNC(:granularity, p.created_at) AS period,
  SUM(p.amount) AS revenue,
  COUNT(p.id) AS transaction_count
FROM payments p
WHERE p.status = 'COMPLETED'
  AND p.created_at BETWEEN :dateFrom AND :dateTo
  AND (:eventId IS NULL OR p.reservation_id IN (
    SELECT id FROM reservations WHERE event_id = :eventId
  ))
GROUP BY period
ORDER BY period ASC
```

#### `getBookingAnalytics(query)`
```sql
SELECT
  DATE_TRUNC(:granularity, r.created_at) AS period,
  COUNT(*) FILTER (WHERE r.status = 'CONFIRMED') AS confirmed,
  COUNT(*) FILTER (WHERE r.status = 'EXPIRED') AS expired,
  COUNT(*) FILTER (WHERE r.status = 'CANCELLED') AS cancelled,
  COUNT(*) AS total,
  ROUND(
    COUNT(*) FILTER (WHERE r.status = 'CONFIRMED')::decimal / NULLIF(COUNT(*), 0) * 100,
    1
  ) AS conversion_rate
FROM reservations r
WHERE r.created_at BETWEEN :dateFrom AND :dateTo
GROUP BY period
ORDER BY period ASC
```

**Interview talking point:** "I wrote analytical SQL queries with filtered aggregations using
PostgreSQL FILTER clauses and DATE_TRUNC for time-series grouping. The dashboard metrics
run in parallel via Promise.all to minimize response latency."

#### `getEventPerformance(query)`
```sql
SELECT
  e.id, e.title, e.date_time,
  e.total_seats,
  e.total_seats - e.available_seats AS seats_sold,
  ROUND((e.total_seats - e.available_seats)::decimal / NULLIF(e.total_seats, 0) * 100, 1) AS sell_through_rate,
  COALESCE(SUM(p.amount), 0) AS revenue
FROM events e
LEFT JOIN reservations r ON r.event_id = e.id AND r.status = 'CONFIRMED'
LEFT JOIN payments p ON p.reservation_id = r.id AND p.status = 'COMPLETED'
GROUP BY e.id
ORDER BY revenue DESC
LIMIT :limit OFFSET :offset
```

### Validation Rules

#### `AnalyticsQueryDto`
```typescript
granularity: @IsOptional(), @IsIn(['day', 'week', 'month']), default 'day'
dateFrom:    @IsOptional(), @IsDateString(), default 30 days ago
dateTo:      @IsOptional(), @IsDateString(), default now
eventId:     @IsOptional(), @IsUUID()
```

#### `AuditLogQueryDto` (extends PaginationDto)
```typescript
userId:      @IsOptional(), @IsUUID()
action:      @IsOptional(), @IsString()
entityType:  @IsOptional(), @IsString()
entityId:    @IsOptional(), @IsUUID()
dateFrom:    @IsOptional(), @IsDateString()
dateTo:      @IsOptional(), @IsDateString()
```

### Security Concerns

| Concern | Handling |
|---------|----------|
| Data exposure | All endpoints ADMIN only; analytics never exposed to regular users |
| SQL injection | All queries use parameterized inputs via TypeORM QueryBuilder |
| Performance | Dashboard queries run in parallel; analytics queries use indexes on created_at |

---

## 13. Promo Codes Module

### Purpose
Create and manage discount codes. Promo codes can be global or event-specific,
percentage-based or fixed, with usage limits and validity windows.

### Main Responsibilities
- CRUD for promo codes (admin)
- Validate promo code at reservation time (user-facing)
- Track usage (increment `current_uses` atomically)
- Auto-expire codes past `valid_until`

### Entities

#### `PromoCode`
```
id              uuid        PK
code            varchar(50) UNIQUE, NOT NULL (e.g., 'SUMMER20')
discount_type   enum        'PERCENTAGE' | 'FIXED'
discount_value  decimal(10,2) NOT NULL (e.g., 20.00 for 20% or $20)
max_uses        int         NOT NULL
current_uses    int         default 0
event_id        uuid        FK → events.id, nullable (null = global)
min_purchase    decimal(10,2) nullable (minimum order total to apply)
valid_from      timestamp   NOT NULL
valid_until     timestamp   NOT NULL
is_active       boolean     default true
created_by      uuid        FK → users.id
created_at      timestamp
```

### Endpoints

| Method | Route | Auth | Role | Description |
|--------|-------|------|------|-------------|
| POST | `/promo-codes` | JWT | ADMIN | Create code |
| GET | `/promo-codes` | JWT | ADMIN | List codes |
| PATCH | `/promo-codes/:id` | JWT | ADMIN | Update code |
| DELETE | `/promo-codes/:id` | JWT | ADMIN | Deactivate |
| POST | `/promo-codes/validate` | JWT | USER+ | Validate code for checkout |

### Service Logic

#### `validate(code, eventId, totalAmount)`
```
1. Find PromoCode by code → 404 "Invalid promo code"
2. Checks:
   a. is_active === true → 400 "Code is no longer active"
   b. valid_from <= now <= valid_until → 400 "Code is expired or not yet active"
   c. current_uses < max_uses → 400 "Code has reached maximum uses"
   d. If event_id is set: must match the reservation's eventId → 400 "Code not valid for this event"
   e. If min_purchase is set: totalAmount >= min_purchase → 400 "Minimum purchase not met"
3. Calculate discount:
   → PERCENTAGE: discount = totalAmount * (discount_value / 100)
   → FIXED: discount = discount_value
   → Cap: discount cannot exceed totalAmount
4. Return { valid: true, discountAmount, newTotal: totalAmount - discount }
```

**Why validate separately from reservation?** Two reasons:
1. UX: Frontend can show the discount preview before creating the reservation.
2. The actual application + usage increment happens inside the reservation transaction (atomic).

### Validation Rules

#### `CreatePromoCodeDto`
```typescript
code:          @IsString(), @MinLength(3), @MaxLength(50), @Matches(/^[A-Z0-9_-]+$/i)
discountType:  @IsEnum(DiscountType)
discountValue: @IsNumber({ maxDecimalPlaces: 2 }), @Min(0.01)
                → If PERCENTAGE: @Max(100)
maxUses:       @IsInt(), @Min(1)
eventId:       @IsOptional(), @IsUUID()
minPurchase:   @IsOptional(), @IsNumber({ maxDecimalPlaces: 2 }), @Min(0)
validFrom:     @IsDateString()
validUntil:    @IsDateString(), @IsAfterField('validFrom')
```

#### `ValidatePromoCodeDto`
```typescript
code:          @IsString()
eventId:       @IsUUID()
totalAmount:   @IsNumber({ maxDecimalPlaces: 2 }), @Min(0.01)
```

---

## 14. Audit Log Module

### Purpose
Automatically records who did what, when, on what entity. Used for compliance, debugging,
and the admin audit log viewer.

### Main Responsibilities
- Provide a service for recording audit entries
- Automatic logging via NestJS interceptor (for key actions)
- Query/filter audit logs for admin

### Entities

#### `AuditLog`
```
id              uuid        PK
user_id         uuid        FK → users.id, nullable (system actions: null)
action          varchar(50) NOT NULL (enum-like: 'USER_LOGIN', 'TICKET_PURCHASED', etc.)
entity_type     varchar(50) NOT NULL ('User', 'Event', 'Ticket', 'Payment', etc.)
entity_id       uuid        NOT NULL
old_value       jsonb       nullable (state before change)
new_value       jsonb       nullable (state after change)
ip_address      varchar(45) nullable (IPv4 or IPv6)
user_agent      varchar(500) nullable
created_at      timestamp   default now()
```

**This table is append-only.** No updates, no deletes. Audit logs are immutable by design.

### Integration Pattern

```typescript
// Other services call AuditLogService directly
class AuditLogService {
  async log(params: {
    userId?: string;
    action: AuditAction;
    entityType: string;
    entityId: string;
    oldValue?: any;
    newValue?: any;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    // Fire-and-forget: don't let audit logging fail the main operation
    await this.auditLogRepo.insert(params).catch(err => {
      this.logger.error('Audit log failed', err);
    });
  }
}
```

**Important:** Audit log writes MUST NOT block or fail the business operation. They use
fire-and-forget with error catching. If the audit table is down, the ticket still gets sold.

### Actions Tracked

| Action | Entity | Triggered by |
|--------|--------|-------------|
| USER_REGISTERED | User | Auth.register |
| USER_LOGIN | User | Auth.login |
| EMAIL_VERIFIED | User | Auth.verifyEmail |
| PASSWORD_RESET | User | Auth.resetPassword |
| USER_UPDATED | User | Users.adminUpdate |
| USER_DELETED | User | Users.softDelete |
| EVENT_CREATED | Event | Events.create |
| EVENT_UPDATED | Event | Events.update |
| EVENT_CANCELLED | Event | Events.cancel |
| VENUE_CREATED | Venue | Venues.create |
| RESERVATION_CREATED | Reservation | Reservations.create |
| RESERVATION_CANCELLED | Reservation | Reservations.cancel |
| RESERVATION_EXPIRED | Reservation | Jobs.expireReservation |
| PAYMENT_INITIATED | Payment | Payments.initiate |
| PAYMENT_COMPLETED | Payment | Payments.processSuccess |
| PAYMENT_FAILED | Payment | Payments.processFailure |
| TICKETS_ISSUED | Ticket | Payments.processSuccess |
| TICKET_VALIDATED | Ticket | Tickets.validate |
| REFUND_REQUESTED | Refund | Refunds.request |
| REFUND_APPROVED | Refund | Refunds.adminProcess |
| REFUND_REJECTED | Refund | Refunds.adminProcess |
| REFUND_PROCESSED | Refund | Refunds.processApproved |
| PROMO_CODE_CREATED | PromoCode | PromoCodes.create |

---

## 15. Module Dependency Graph

Understanding which modules depend on which prevents circular imports and guides the
build order.

```
                    ┌──────────┐
                    │  Common  │ (Guards, Decorators, Pipes, Filters)
                    └────┬─────┘
                         │ used by all modules
         ┌───────────────┼───────────────────────┐
         │               │                       │
    ┌────▼────┐    ┌─────▼─────┐          ┌──────▼──────┐
    │  Auth   │◄───│  Users    │          │  AuditLog   │
    │         │    │           │          │             │
    └────┬────┘    └─────┬─────┘          └──────▲──────┘
         │               │                       │ used by all modules
         │         ┌─────▼──────┐                │
         │         │  Venues    │────────────────┘
         │         └─────┬──────┘
         │               │
         │         ┌─────▼──────┐
         │         │   Seats    │
         │         └─────┬──────┘
         │               │
         │         ┌─────▼──────┐
         │         │  Events    │──────┐
         │         └─────┬──────┘      │
         │               │             │
         │    ┌──────────▼──────────┐  │
         │    │   Reservations      │◄─┤
         │    │ (depends: Events,   │  │
         │    │  Seats, PromoCodes) │  │
         │    └──────────┬──────────┘  │
         │               │             │
         │    ┌──────────▼──────────┐  │
         │    │    Payments         │  │
         │    │ (depends:           │  │
         │    │  Reservations)      │  │
         │    └──────────┬──────────┘  │
         │               │             │
         │    ┌──────────▼──────────┐  │      ┌───────────────────┐
         │    │    Tickets          │  │      │  Notifications    │
         │    │ (depends:           │  │      │  (depends: none)  │
         │    │  Reservations,      │  │      │  used by: Jobs    │
         │    │  Events)            │  │      └─────────▲─────────┘
         │    └──────────┬──────────┘  │                │
         │               │             │                │
         │    ┌──────────▼──────────┐  │      ┌─────────┴─────────┐
         │    │    Refunds          │──┘      │     Jobs          │
         │    │ (depends: Payments, │         │ (depends:         │
         │    │  Tickets, Events)   │─────────│  Notifications,   │
         │    └──────────┬──────────┘         │  Reservations,    │
         │               │                    │  Waitlist)        │
         │    ┌──────────▼──────────┐         └───────────────────┘
         │    │   Waitlist          │
         │    │ (depends: Events)   │
         │    │ (listens: Refunds   │
         │    │  via EventEmitter)  │
         │    └─────────────────────┘
         │
         │    ┌─────────────────────┐
         └───►│   Admin/Analytics   │
              │ (reads from:        │
              │  all entities)      │
              └─────────────────────┘
```

### Circular Dependency Prevention

The Refunds → Waitlist connection uses **NestJS EventEmitter2** (event bus), NOT a direct
import. This means:

- `RefundsModule` does NOT import `WaitlistModule`
- `RefundsService` emits `seats.freed` event after processing a refund
- `WaitlistService` subscribes to `seats.freed` with `@OnEvent('seats.freed')`
- No circular dependency

Similarly, **Jobs module** depends on services but services don't depend on Jobs. The
decoupling is: `Service → enqueues job → BullMQ → Job Processor → calls Service methods`.

---

## 16. Cross-Cutting Concerns

These are not modules but architectural decisions that affect every module.

### 16.1 Global Exception Filter

```typescript
// All exceptions pass through this filter for consistent error response format
{
  statusCode: 409,
  message: "One or more seats are no longer available",
  error: "Conflict",
  timestamp: "2026-04-14T10:30:00Z",
  path: "/api/v1/reservations"
}
```

Catches:
- `HttpException` subclasses → pass through with their status code
- `QueryFailedError` (TypeORM) → check for UNIQUE constraint → 409; otherwise 500
- `EntityNotFoundError` → 404
- Unknown errors → 500 with generic message (never expose stack traces in production)

### 16.2 Response Transformation Interceptor

Wraps all successful responses in a standard envelope:
```json
{
  "success": true,
  "data": { ... },
  "meta": {                  // only for paginated responses
    "total": 150,
    "page": 1,
    "limit": 20,
    "totalPages": 8
  }
}
```

### 16.3 Logging Interceptor

Logs every request:
```
[2026-04-14 10:30:00] POST /api/v1/reservations - userId: abc123 - 201 - 145ms
```

For non-production: also logs request body (with sensitive fields redacted).

### 16.4 Timeout Interceptor

30-second timeout on all requests. If a handler takes longer (e.g., DB deadlock), the
request is terminated with 408 Request Timeout.

### 16.5 Rate Limiting

Using `@nestjs/throttler` with Redis store:

| Endpoint Group | Limit | Window |
|----------------|-------|--------|
| Auth (login, register) | 5 requests | 15 minutes |
| Auth (forgot-password) | 3 requests | 60 minutes |
| Reservations (create) | 10 requests | 1 minute |
| Payments (create) | 5 requests | 1 minute |
| General API | 100 requests | 1 minute |
| Webhooks | exempt | — |

### 16.6 Pagination Pattern

All list endpoints use the same pattern:

```typescript
class PaginationDto {
  @IsOptional() @IsInt() @Min(1) @Max(100)
  limit: number = 20;

  @IsOptional() @IsInt() @Min(1)
  page: number = 1;
}

interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
```

### 16.7 Environment Configuration

```
NODE_ENV=development|production|test

# Database
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=ticketvault

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=

# JWT
JWT_ACCESS_SECRET=<random-64-char>
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_SECRET=<random-64-char>
JWT_REFRESH_EXPIRY=7d

# Mail
MAIL_HOST=smtp.mailtrap.io
MAIL_PORT=587
MAIL_USER=
MAIL_PASS=
MAIL_FROM=noreply@ticketvault.com

# Payment
PAYMENT_PROVIDER=mock
STRIPE_SECRET_KEY=
STRIPE_WEBHOOK_SECRET=

# App
APP_PORT=3000
APP_URL=http://localhost:3000
FRONTEND_URL=http://localhost:4200
TICKET_SECRET=<random-32-char>       # For HMAC ticket QR signing
RESERVATION_TTL_MINUTES=10
WAITLIST_CLAIM_MINUTES=30
```

All values accessed via `@nestjs/config` `ConfigService` with typed config factories.
Zero `process.env` calls scattered through the codebase.

### 16.8 Testing Strategy

| Type | Tool | Location | Coverage |
|------|------|----------|----------|
| Unit | Jest | `*.spec.ts` colocated with source | Services (mock dependencies) |
| Integration | Jest + TypeORM | `test/*.e2e-spec.ts` | DB operations, transaction correctness |
| E2E | Jest + Supertest | `test/*.e2e-spec.ts` | Full API request flows |
| Concurrency | Custom script | `test/concurrency.spec.ts` | Parallel reservation stress test |

**Critical test scenarios:**
1. Two users reserve the same seat simultaneously → only one succeeds
2. Reservation expires → seats become available
3. Payment webhook processed twice → second is idempotent
4. Refresh token used twice → second use revokes entire family
5. Full booking flow: register → login → browse → reserve → pay → get ticket
6. Full refund flow: refund → seats freed → waitlist notified

---

## Summary: What Each Module Demonstrates for Your CV

| Module | Backend Concept | Interview Strength |
|--------|----------------|--------------------|
| Auth | JWT rotation, family-based theft detection, bcrypt | "How do you secure a token-based auth system?" |
| Users | RBAC, role escalation prevention | "How do you implement role-based access?" |
| Events | Caching, cache invalidation, state machines | "How do you handle hot endpoints?" |
| Venues/Seats | Relational modeling, bulk operations | "How do you model a flex seat layout?" |
| Reservations | Distributed locks, pessimistic/optimistic locking | "How do you prevent double-selling?" |
| Payments | Idempotency, webhook security, provider abstraction | "How do you handle payment reliability?" |
| Tickets | QR security (HMAC), PDF generation, background jobs | "How do you generate secure tickets?" |
| Refunds | Multi-step orchestration, event-driven side effects | "How do you process cascading refunds?" |
| Waitlist | FIFO queues, event-driven auto-promotion | "How do you handle sold-out demand?" |
| Notifications | Template engine, async job processing | "How do you handle transactional emails?" |
| Admin | Analytical SQL, time-series aggregation | "Can you write complex analytics queries?" |
| Audit Log | Compliance, fire-and-forget pattern | "How do you track changes for audit?" |

---

**Phase 2 is complete.** This document is the engineering blueprint. Every module's purpose,
responsibilities, entities, endpoints, logic, security posture, and validation rules are
defined. When you're ready, confirm and I'll begin **Phase 3: Implementation** — starting with
project initialization, config, database setup, and building modules in dependency order.

/* TicketVault domain types — mirrors backend API contracts */

export interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: "USER" | "ADMIN" | "SUPER_ADMIN";
    isVerified: boolean;
    isActive: boolean;
    createdAt: string;
    updatedAt: string;
}

export interface AuthTokens {
    accessToken: string;
    refreshToken: string;
}

export interface Event {
    id: string;
    title: string;
    description: string;
    category: EventCategory | string;
    /* backend uses startDate/endDate; mock uses date/time */
    startDate?: string;
    endDate?: string;
    date?: string;
    time?: string;
    imageUrl?: string | null;
    status: string;
    venue?: Venue;
    venueId?: string;
    basePrice?: number;
    availableSeats?: number;
    totalSeats?: number;
    createdAt: string;
    updatedAt?: string;
}

export type EventCategory =
    | "concert"
    | "sports"
    | "theater"
    | "comedy"
    | "conference"
    | "festival"
    | "other";

export interface Venue {
    id: string;
    name: string;
    description?: string | null;
    address: string;
    city: string;
    state?: string;
    country: string;
    capacity?: number;
    totalCapacity?: number;
    isActive?: boolean;
    sections?: VenueSection[];
}

export interface VenueSection {
    id: string;
    name: string;
    rows: number;
    seatsPerRow: number;
    priceMultiplier: number;
}

export interface EventSeat {
    id: string;
    /* backend fields */
    section?: string;
    row: string;
    number?: number;
    tier?: string;
    /* mock-data compat */
    sectionName?: string;
    seatNumber?: number;
    price: number;
    status: string;
}

export interface Reservation {
    id: string;
    userId: string;
    eventId: string;
    seats: EventSeat[];
    totalAmount: number;
    status: "pending" | "confirmed" | "expired" | "cancelled";
    expiresAt: string;
    createdAt: string;
}

export interface Payment {
    id: string;
    reservationId: string;
    amount: number;
    currency: string;
    status: "pending" | "completed" | "failed" | "refunded";
    idempotencyKey: string;
    createdAt: string;
}

export interface Ticket {
    id: string;
    ticketNumber?: string;
    event: Event;
    eventSeat?: EventSeat;
    /* mock-data compat */
    sectionName?: string;
    row?: string;
    seatNumber?: number;
    qrCode?: string;
    qrPayload?: string;
    status: string;
    purchasedAt?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface Refund {
    id: string;
    ticketId: string;
    amount: number;
    reason: string;
    status: "pending" | "approved" | "rejected" | "processed";
    createdAt: string;
}

export interface WaitlistEntry {
    id: string;
    eventId: string;
    userId: string;
    position: number;
    status: "waiting" | "notified" | "expired" | "fulfilled";
    createdAt: string;
}

export interface PromoCode {
    id: string;
    code: string;
    discountType: "percentage" | "fixed";
    discountValue: number;
    maxUses: number;
    currentUses: number;
    validFrom: string;
    validUntil: string;
    isActive: boolean;
}

export interface PaginatedResponse<T> {
    data: T[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export interface EventFilters {
    category?: EventCategory;
    city?: string;
    dateFrom?: string;
    dateTo?: string;
    minPrice?: number;
    maxPrice?: number;
    search?: string;
    page?: number;
    limit?: number;
}

export interface DashboardStats {
    totalEvents: number;
    totalRevenue: number;
    totalTicketsSold: number;
    totalCustomers: number;
    revenueByMonth: { month: string; revenue: number }[];
    topEvents: { event: Event; ticketsSold: number; revenue: number }[];
}

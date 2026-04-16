const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";

type FetchOptions = RequestInit & {
    token?: string;
};

async function request<T>(endpoint: string, options: FetchOptions = {}): Promise<T> {
    const { token, headers, ...rest } = options;

    const res = await fetch(`${API_BASE}${endpoint}`, {
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...headers,
        },
        ...rest,
    });

    if (!res.ok) {
        const error = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(error.message || `Request failed: ${res.status}`);
    }

    if (res.status === 204) return undefined as T;

    const json = await res.json();
    /* Backend wraps responses as { success, data } — unwrap automatically */
    if (json && typeof json === "object" && "success" in json && "data" in json) {
        return json.data as T;
    }
    return json as T;
}

export const api = {
    /* Auth */
    register: (body: { email: string; password: string; firstName: string; lastName: string }) =>
        request("/auth/register", { method: "POST", body: JSON.stringify(body) }),

    login: (body: { email: string; password: string }) =>
        request("/auth/login", { method: "POST", body: JSON.stringify(body) }),

    me: (token: string) =>
        request("/auth/me", { token }),

    /* Events */
    getEvents: (params?: Record<string, string>) => {
        const qs = params ? `?${new URLSearchParams(params)}` : "";
        return request(`/events${qs}`);
    },

    getEvent: (id: string) =>
        request(`/events/${encodeURIComponent(id)}`),

    getEventSeats: (eventId: string) =>
        request(`/events/${encodeURIComponent(eventId)}/seats`),

    createEvent: (body: Record<string, unknown>, token: string) =>
        request("/events", { method: "POST", body: JSON.stringify(body), token }),

    updateEvent: (id: string, body: Record<string, unknown>, token: string) =>
        request(`/events/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body), token }),

    /* Venues */
    getVenues: (token: string) =>
        request("/venues", { token }),

    getVenue: (id: string, token: string) =>
        request(`/venues/${encodeURIComponent(id)}`, { token }),

    createVenue: (body: Record<string, unknown>, token: string) =>
        request("/venues", { method: "POST", body: JSON.stringify(body), token }),

    updateVenue: (id: string, body: Record<string, unknown>, token: string) =>
        request(`/venues/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(body), token }),

    /* Reservations */
    createReservation: (body: { eventId: string; eventSeatIds: string[] }, token: string) =>
        request("/reservations", { method: "POST", body: JSON.stringify(body), token }),

    getReservation: (id: string, token: string) =>
        request(`/reservations/${encodeURIComponent(id)}`, { token }),

    cancelReservation: (id: string, token: string) =>
        request(`/reservations/${encodeURIComponent(id)}/cancel`, { method: "POST", token }),

    /* Payments */
    createPayment: (body: { reservationId: string; idempotencyKey: string }, token: string) =>
        request("/payments", { method: "POST", body: JSON.stringify(body), token }),

    /* Tickets */
    getMyTickets: (token: string) =>
        request("/tickets", { token }),

    validateTicket: (body: { qrCode: string }, token: string) =>
        request("/tickets/validate", { method: "POST", body: JSON.stringify(body), token }),

    /* Refunds */
    requestRefund: (body: { ticketId: string; reason: string }, token: string) =>
        request("/refunds", { method: "POST", body: JSON.stringify(body), token }),

    /* Waitlist */
    joinWaitlist: (eventId: string, token: string) =>
        request(`/waitlist/${encodeURIComponent(eventId)}`, { method: "POST", token }),

    getWaitlistPosition: (eventId: string, token: string) =>
        request(`/waitlist/${encodeURIComponent(eventId)}/position`, { token }),

    /* Promo Codes */
    validatePromo: (code: string) =>
        request(`/promo-codes/${encodeURIComponent(code)}/validate`),

    createPromo: (body: Record<string, unknown>, token: string) =>
        request("/promo-codes", { method: "POST", body: JSON.stringify(body), token }),
};

import type { Event, EventSeat } from "./types";

/** Map backend Event response to the shape the UI expects */
export function normalizeEvent(e: Record<string, unknown>): Event {
    const raw = e as unknown as Event & { startDate?: string; endDate?: string };
    const dateStr = raw.date || raw.startDate || raw.createdAt;
    return {
        ...raw,
        date: dateStr,
        time:
            raw.time ||
            (raw.startDate
                ? new Date(raw.startDate).toLocaleTimeString("en-US", {
                      hour: "numeric",
                      minute: "2-digit",
                  })
                : ""),
        imageUrl: raw.imageUrl || "/placeholder-event.svg",
        venue: raw.venue
            ? {
                  ...raw.venue,
                  capacity: raw.venue.capacity ?? raw.venue.totalCapacity ?? 0,
                  sections: raw.venue.sections ?? [],
              }
            : undefined,
        basePrice: raw.basePrice ?? 0,
        availableSeats: raw.availableSeats ?? 0,
        totalSeats: raw.totalSeats ?? 0,
    };
}

/** Map backend EventSeat response to the shape the UI expects */
export function normalizeSeat(s: Record<string, unknown>): EventSeat {
    const raw = s as unknown as EventSeat;
    return {
        ...raw,
        sectionName: raw.sectionName || raw.section || "",
        seatNumber: raw.seatNumber ?? raw.number ?? 0,
        status: (raw.status?.toLowerCase() ?? "available") as EventSeat["status"],
    };
}

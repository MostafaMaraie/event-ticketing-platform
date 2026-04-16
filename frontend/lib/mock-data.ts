import type {
    Event,
    Venue,
    EventSeat,
    Ticket,
    DashboardStats,
} from "./types";

/* ───── Venues ───── */

export const mockVenues: Venue[] = [
    {
        id: "v1",
        name: "The Grand Amphitheatre",
        address: "850 Saint-Catherine St W",
        city: "Montreal",
        state: "QC",
        country: "Canada",
        capacity: 3200,
        sections: [
            { id: "s1", name: "Orchestra", rows: 12, seatsPerRow: 20, priceMultiplier: 2.0 },
            { id: "s2", name: "Mezzanine", rows: 8, seatsPerRow: 24, priceMultiplier: 1.5 },
            { id: "s3", name: "Balcony", rows: 10, seatsPerRow: 30, priceMultiplier: 1.0 },
        ],
    },
    {
        id: "v2",
        name: "Harbourfront Arena",
        address: "235 Queens Quay W",
        city: "Toronto",
        state: "ON",
        country: "Canada",
        capacity: 5000,
        sections: [
            { id: "s4", name: "Floor", rows: 20, seatsPerRow: 25, priceMultiplier: 2.5 },
            { id: "s5", name: "Lower Bowl", rows: 15, seatsPerRow: 30, priceMultiplier: 1.8 },
            { id: "s6", name: "Upper Bowl", rows: 20, seatsPerRow: 35, priceMultiplier: 1.0 },
        ],
    },
    {
        id: "v3",
        name: "Civic Theatre",
        address: "1 King St E",
        city: "Ottawa",
        state: "ON",
        country: "Canada",
        capacity: 800,
        sections: [
            { id: "s7", name: "Stalls", rows: 10, seatsPerRow: 15, priceMultiplier: 1.8 },
            { id: "s8", name: "Circle", rows: 6, seatsPerRow: 20, priceMultiplier: 1.2 },
        ],
    },
];

/* ───── Events ───── */

export const mockEvents: Event[] = [
    {
        id: "e1",
        title: "Aurora Borealis Symphony",
        description:
            "A breathtaking orchestral experience blending classical compositions with ambient northern lights visuals projected across the Grand Amphitheatre's ceiling dome. Featuring world-renowned conductor Elara Voss and the Nordic Philharmonic.",
        category: "concert",
        date: "2025-09-14",
        time: "19:30",
        imageUrl: "https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=800&q=80",
        status: "published",
        venue: mockVenues[0],
        basePrice: 75,
        availableSeats: 1480,
        totalSeats: 3200,
        createdAt: "2025-01-15T10:00:00Z",
    },
    {
        id: "e2",
        title: "Code & Beats Festival",
        description:
            "A 2-day convergence of electronic music and creative coding. Live-coded visuals meet pulsating beats from Rezz, Flume, and emerging artists. Interactive installations, workshops on generative art, and a sunset rooftop afterparty.",
        category: "festival",
        date: "2025-08-22",
        time: "14:00",
        imageUrl: "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=800&q=80",
        status: "published",
        venue: mockVenues[1],
        basePrice: 120,
        availableSeats: 2300,
        totalSeats: 5000,
        createdAt: "2025-02-01T12:00:00Z",
    },
    {
        id: "e3",
        title: "Sarah Millican — Late Bloomer Tour",
        description:
            "The beloved comedian returns with a brand-new hour of hilarious observations on life, love, and the absurdity of modern living. An intimate evening of non-stop laughter at the Civic Theatre.",
        category: "comedy",
        date: "2025-10-05",
        time: "20:00",
        imageUrl: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=800&q=80",
        status: "published",
        venue: mockVenues[2],
        basePrice: 55,
        availableSeats: 42,
        totalSeats: 800,
        createdAt: "2025-03-10T09:00:00Z",
    },
    {
        id: "e4",
        title: "Raptors vs. Celtics — Playoff Game 3",
        description:
            "The Eastern Conference Semifinals reach a fever pitch as the Raptors host Game 3 at Harbourfront Arena. Will Toronto take the series lead? Expect deafening energy and highlight-reel plays.",
        category: "sports",
        date: "2025-05-18",
        time: "18:00",
        imageUrl: "https://images.unsplash.com/photo-1546519638-68e109498ffc?w=800&q=80",
        status: "published",
        venue: mockVenues[1],
        basePrice: 150,
        availableSeats: 820,
        totalSeats: 5000,
        createdAt: "2025-04-01T14:00:00Z",
    },
    {
        id: "e5",
        title: "The Glass Menagerie",
        description:
            "Tennessee Williams' timeless masterpiece brought to life with a stunning minimalist staging. Memory, fragility, and escape collide in this Olivier Award-winning production directed by Ivo van Hove.",
        category: "theater",
        date: "2025-11-12",
        time: "19:00",
        imageUrl: "https://images.unsplash.com/photo-1503095396549-807759245b35?w=800&q=80",
        status: "published",
        venue: mockVenues[2],
        basePrice: 65,
        availableSeats: 310,
        totalSeats: 800,
        createdAt: "2025-05-20T11:00:00Z",
    },
    {
        id: "e6",
        title: "DevForward Conference 2025",
        description:
            "Canada's premier developer conference. 3 days of cutting-edge talks on AI engineering, system design, and open source. Speakers include Guillermo Rauch, Sarah Drasner, and Dan Abramov. Hands-on workshops included.",
        category: "conference",
        date: "2025-09-28",
        time: "09:00",
        imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800&q=80",
        status: "published",
        venue: mockVenues[0],
        basePrice: 299,
        availableSeats: 1800,
        totalSeats: 3200,
        createdAt: "2025-06-01T08:00:00Z",
    },
];

/* ───── Seats for event e1 (sample) ───── */

function generateSeats(eventId: string): EventSeat[] {
    const sections = [
        { name: "Orchestra", rows: 3, seatsPerRow: 8, price: 150 },
        { name: "Mezzanine", rows: 3, seatsPerRow: 10, price: 112 },
        { name: "Balcony", rows: 3, seatsPerRow: 12, price: 75 },
    ];

    const seats: EventSeat[] = [];
    let seatIdx = 0;

    for (const section of sections) {
        for (let r = 1; r <= section.rows; r++) {
            const rowLabel = String.fromCharCode(64 + r);
            for (let s = 1; s <= section.seatsPerRow; s++) {
                seatIdx++;
                const rand = Math.random();
                seats.push({
                    id: `seat-${eventId}-${seatIdx}`,
                    sectionName: section.name,
                    row: rowLabel,
                    seatNumber: s,
                    price: section.price,
                    status: rand < 0.3 ? "sold" : rand < 0.4 ? "reserved" : "available",
                });
            }
        }
    }
    return seats;
}

export const mockSeats: Record<string, EventSeat[]> = {
    e1: generateSeats("e1"),
    e2: generateSeats("e2"),
    e3: generateSeats("e3"),
    e4: generateSeats("e4"),
};

/* ───── Tickets (for "My Tickets") ───── */

export const mockTickets: Ticket[] = [
    {
        id: "t1",
        event: mockEvents[0],
        sectionName: "Orchestra",
        row: "B",
        seatNumber: 5,
        qrCode: "QR-AURORA-B5-2025",
        status: "valid",
        purchasedAt: "2025-07-10T15:30:00Z",
    },
    {
        id: "t2",
        event: mockEvents[3],
        sectionName: "Lower Bowl",
        row: "D",
        seatNumber: 14,
        qrCode: "QR-RAPTORS-D14-2025",
        status: "valid",
        purchasedAt: "2025-04-22T09:15:00Z",
    },
    {
        id: "t3",
        event: mockEvents[1],
        sectionName: "Floor",
        row: "A",
        seatNumber: 3,
        qrCode: "QR-CODE-A3-2025",
        status: "used",
        purchasedAt: "2025-08-01T18:00:00Z",
    },
];

/* ───── Dashboard Stats ───── */

export const mockDashboardStats: DashboardStats = {
    totalEvents: 6,
    totalRevenue: 284_750,
    totalTicketsSold: 1_842,
    totalCustomers: 1_210,
    revenueByMonth: [
        { month: "Jan", revenue: 18_200 },
        { month: "Feb", revenue: 24_500 },
        { month: "Mar", revenue: 31_800 },
        { month: "Apr", revenue: 42_100 },
        { month: "May", revenue: 56_300 },
        { month: "Jun", revenue: 48_900 },
        { month: "Jul", revenue: 62_950 },
    ],
    topEvents: [
        { event: mockEvents[3], ticketsSold: 620, revenue: 93_000 },
        { event: mockEvents[1], ticketsSold: 480, revenue: 57_600 },
        { event: mockEvents[5], ticketsSold: 310, revenue: 92_690 },
    ],
};

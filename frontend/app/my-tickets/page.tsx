"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
    Ticket as TicketIcon,
    CalendarBlank,
    MapPin,
    QrCode,
    CircleNotch,
    SignIn,
} from "@phosphor-icons/react";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { mockTickets } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Ticket } from "@/lib/types";

const statusVariant: Record<string, "success" | "default" | "danger"> = {
    valid: "success",
    used: "default",
    cancelled: "danger",
    ACTIVE: "success",
    USED: "default",
    CANCELLED: "danger",
    REFUNDED: "danger",
};

export default function MyTicketsPage() {
    const { user, loading: authLoading } = useAuth();
    const [tickets, setTickets] = useState<Ticket[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (authLoading) return;
        if (!user) {
            setLoading(false);
            return;
        }
        const token = localStorage.getItem("tv_access_token");
        if (!token) {
            setLoading(false);
            return;
        }
        api.getMyTickets(token)
            .then((data) => {
                if (Array.isArray(data)) setTickets(data as Ticket[]);
            })
            .catch(() => {
                /* keep mock tickets as fallback */
            })
            .finally(() => setLoading(false));
    }, [user, authLoading]);

    /* Not authenticated — prompt to sign in */
    if (!authLoading && !user) {
        return (
            <div className="mx-auto max-w-4xl px-6 py-10">
                <Card className="p-16 text-center">
                    <SignIn size={48} weight="duotone" className="mx-auto text-ink-tertiary/40" />
                    <h2 className="mt-4 text-lg font-semibold text-ink">
                        Sign in to view your tickets
                    </h2>
                    <p className="mt-1 text-sm text-ink-secondary">
                        You need to be signed in to see your purchased tickets.
                    </p>
                    <Link href="/login" className="mt-6 inline-block">
                        <Button>Sign In</Button>
                    </Link>
                </Card>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl px-6 py-10">
            <div className="flex items-center justify-between mb-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-ink" style={{ fontFamily: "var(--font-display)" }}>
                        My Tickets
                    </h1>
                    <p className="mt-1 text-sm text-ink-secondary">
                        {tickets.length} {tickets.length === 1 ? "ticket" : "tickets"} in
                        your collection
                    </p>
                </div>
                <Link href="/events">
                    <Button variant="secondary" size="sm">
                        Browse Events
                    </Button>
                </Link>
            </div>

            {tickets.length === 0 ? (
                <Card className="p-16 text-center">
                    <TicketIcon
                        size={48}
                        weight="duotone"
                        className="mx-auto text-ink-tertiary/40"
                    />
                    <h2 className="mt-4 text-lg font-semibold text-ink">
                        No tickets yet
                    </h2>
                    <p className="mt-1 text-sm text-ink-secondary">
                        Explore events and book your first experience.
                    </p>
                    <Link href="/events" className="mt-6 inline-block">
                        <Button>Browse Events</Button>
                    </Link>
                </Card>
            ) : (
                <div className="space-y-4">
                    {tickets.map((ticket) => (
                        <Card key={ticket.id} hover className="overflow-hidden">
                            <div className="flex flex-col sm:flex-row">
                                {/* Image */}
                                {(ticket.event.imageUrl) && (
                                    <div className="relative w-full sm:w-48 h-36 sm:h-auto shrink-0">
                                        <Image
                                            src={ticket.event.imageUrl}
                                            alt={ticket.event.title}
                                            fill
                                            className="object-cover"
                                            sizes="(max-width: 640px) 100vw, 192px"
                                        />
                                    </div>
                                )}

                                {/* Content */}
                                <div className="flex-1 p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1.5">
                                            <Badge variant={statusVariant[ticket.status] || "default"}>
                                                {ticket.status}
                                            </Badge>
                                            <Badge variant="default">{ticket.event.category}</Badge>
                                        </div>
                                        <h3 className="text-base font-semibold text-ink truncate">
                                            {ticket.event.title}
                                        </h3>
                                        <div className="mt-2 flex flex-wrap gap-4 text-sm text-ink-secondary">
                                            <span className="flex items-center gap-1.5">
                                                <CalendarBlank size={14} />
                                                {new Date(ticket.event.startDate || ticket.event.date || ticket.event.createdAt).toLocaleDateString(
                                                    "en-US",
                                                    { month: "short", day: "numeric", year: "numeric" },
                                                )}
                                            </span>
                                            {ticket.event.venue && (
                                                <span className="flex items-center gap-1.5">
                                                    <MapPin size={14} />
                                                    {ticket.event.venue.name}
                                                </span>
                                            )}
                                        </div>
                                        <p className="mt-1.5 text-xs text-ink-tertiary">
                                            {ticket.eventSeat?.section || ticket.sectionName} · Row {ticket.eventSeat?.row || ticket.row} · Seat{" "}
                                            {ticket.eventSeat?.number ?? ticket.seatNumber}
                                        </p>
                                    </div>

                                    {/* QR placeholder */}
                                    <div className="flex flex-col items-center gap-2 shrink-0">
                                        <div className="h-20 w-20 rounded-xl bg-canvas border border-whisper flex items-center justify-center">
                                            <QrCode
                                                size={40}
                                                weight="duotone"
                                                className="text-ink/30"
                                            />
                                        </div>
                                        <span className="text-[10px] font-mono text-ink-tertiary">
                                            {ticket.ticketNumber || ticket.qrCode || ticket.qrPayload}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    );
}
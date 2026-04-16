"use client";

import { useState, useMemo, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
    ArrowLeft,
    Armchair,
    ShoppingCart,
    Timer,
} from "@phosphor-icons/react";
import { Button } from "../../../components/ui/button";
import { Card } from "../../../components/ui/card";
import { Badge } from "../../../components/ui/badge";
import { mockEvents, mockSeats } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { normalizeSeat, normalizeEvent } from "@/lib/normalize";
import type { Event, EventSeat } from "@/lib/types";

const statusColors: Record<string, string> = {
    available: "bg-accent/15 border-accent/30 hover:bg-accent/25 cursor-pointer",
    reserved: "bg-warning/15 border-warning/30 cursor-not-allowed opacity-50",
    sold: "bg-ink/10 border-ink/15 cursor-not-allowed opacity-30",
    selected: "bg-accent text-white border-accent cursor-pointer ring-2 ring-accent/30 ring-offset-1",
};

export default function SeatSelectionPage() {
    const { id } = useParams<{ id: string }>();
    const router = useRouter();

    const [event, setEvent] = useState<Event | undefined>(
        mockEvents.find((e) => e.id === id),
    );
    const [seats, setSeats] = useState<EventSeat[]>(mockSeats[id] || []);
    const [selected, setSelected] = useState<Set<string>>(new Set());

    /* Fetch real event + seats — fall back to mock data */
    useEffect(() => {
        let cancelled = false;
        api.getEvent(id)
            .then((data) => {
                if (!cancelled && data) setEvent(normalizeEvent(data as Record<string, unknown>));
            })
            .catch(() => { });
        api.getEventSeats(id)
            .then((data) => {
                if (!cancelled && Array.isArray(data) && data.length > 0) {
                    setSeats((data as Record<string, unknown>[]).map(normalizeSeat));
                }
            })
            .catch(() => { });
        return () => { cancelled = true; };
    }, [id]);

    /* Countdown timer (mock: starts at 10:00 when seats are selected) */
    const [secondsLeft, setSecondsLeft] = useState(600);
    useEffect(() => {
        if (selected.size === 0) {
            setSecondsLeft(600);
            return;
        }
        const interval = setInterval(() => {
            setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
        }, 1000);
        return () => clearInterval(interval);
    }, [selected.size]);

    const timerMin = Math.floor(secondsLeft / 60);
    const timerSec = secondsLeft % 60;
    const timerUrgent = secondsLeft < 120;

    const sections = useMemo(() => {
        const map = new Map<string, EventSeat[]>();
        for (const seat of seats) {
            const sec = seat.sectionName || "";
            if (!map.has(sec)) map.set(sec, []);
            map.get(sec)!.push(seat);
        }
        return map;
    }, [seats]);

    const [activeSection, setActiveSection] = useState<string>(
        sections.keys().next().value || "",
    );

    /* Compute section prices for tab hints */
    const sectionPrices = useMemo(() => {
        const prices: Record<string, number> = {};
        for (const [name, seatList] of sections) {
            prices[name] = Math.min(...seatList.map((s) => s.price));
        }
        return prices;
    }, [sections]);

    const selectedSeats = seats.filter((s) => selected.has(s.id));
    const totalPrice = selectedSeats.reduce((sum, s) => sum + s.price, 0);

    function toggleSeat(seat: EventSeat) {
        if (seat.status !== "available") return;
        setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(seat.id)) next.delete(seat.id);
            else if (next.size < 8) next.add(seat.id);
            return next;
        });
    }

    if (!event) return null;

    return (
        <div className="mx-auto max-w-7xl px-6 py-10">
            {/* Back */}
            <Link
                href={`/events/${id}`}
                className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors mb-6"
            >
                <ArrowLeft size={16} />
                Back to event
            </Link>

            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-ink" style={{ fontFamily: "var(--font-display)" }}>
                        Select Your Seats
                    </h1>
                    <p className="mt-1 text-sm text-ink-secondary">
                        {event.title}{event.venue ? ` — ${event.venue.name}` : ""}
                    </p>
                </div>

                {/* Timer (visible when seats selected) */}
                {selected.size > 0 && (
                    <div
                        className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-mono ${timerUrgent
                            ? "bg-red-50 border-red-200 text-red-600"
                            : "bg-surface border-whisper text-ink-secondary"
                            }`}
                    >
                        <Timer
                            size={16}
                            weight="duotone"
                            className={timerUrgent ? "text-red-500" : "text-ink-tertiary"}
                        />
                        <span className="font-semibold tabular-nums">
                            {timerMin}:{timerSec.toString().padStart(2, "0")}
                        </span>
                        <span className="text-xs">remaining</span>
                    </div>
                )}
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Seat map area (8 cols) */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Section tabs with price hints */}
                    <div className="flex flex-wrap gap-2">
                        {Array.from(sections.keys()).map((name) => (
                            <button
                                key={name}
                                onClick={() => setActiveSection(name)}
                                className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer ${activeSection === name
                                    ? "bg-accent text-white border-accent"
                                    : "bg-surface text-ink-secondary border-whisper hover:text-ink hover:border-ink/20"
                                    }`}
                            >
                                {name}
                                <span className="ml-1.5 opacity-70 text-xs">
                                    from ${sectionPrices[name]}
                                </span>
                            </button>
                        ))}
                    </div>

                    {/* Legend */}
                    <div className="flex flex-wrap gap-5 text-xs text-ink-secondary">
                        <span className="flex items-center gap-1.5">
                            <span className="h-3.5 w-3.5 rounded-[3px] bg-accent/15 border border-accent/30" />
                            Available
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="h-3.5 w-3.5 rounded-[3px] bg-accent border border-accent" />
                            Selected
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="h-3.5 w-3.5 rounded-[3px] bg-warning/15 border border-warning/30" />
                            Reserved
                        </span>
                        <span className="flex items-center gap-1.5">
                            <span className="h-3.5 w-3.5 rounded-[3px] bg-ink/10 border border-ink/15" />
                            Sold
                        </span>
                    </div>

                    {/* Stage indicator — wider, curved */}
                    <div className="flex justify-center">
                        <div className="w-72 h-9 rounded-t-full bg-gradient-to-b from-canvas to-whisper/50 border border-whisper border-b-0 flex items-center justify-center text-[11px] font-semibold text-ink-tertiary uppercase tracking-[0.15em]">
                            Stage
                        </div>
                    </div>

                    {/* Seats grid */}
                    <Card className="p-6 overflow-x-auto">
                        {(() => {
                            const sectionSeats = sections.get(activeSection) || [];
                            const rows = new Map<string, EventSeat[]>();
                            for (const seat of sectionSeats) {
                                if (!rows.has(seat.row)) rows.set(seat.row, []);
                                rows.get(seat.row)!.push(seat);
                            }

                            return (
                                <div className="space-y-2.5 min-w-fit">
                                    {Array.from(rows.entries()).map(([rowLabel, rowSeats]) => (
                                        <div key={rowLabel} className="flex items-center gap-3">
                                            <span className="w-6 text-[11px] font-semibold text-ink-tertiary text-right shrink-0">
                                                {rowLabel}
                                            </span>
                                            <div className="flex gap-2">
                                                {rowSeats
                                                    .sort((a, b) => (a.seatNumber ?? 0) - (b.seatNumber ?? 0))
                                                    .map((seat) => {
                                                        const isSelected = selected.has(seat.id);
                                                        const statusClass = isSelected
                                                            ? statusColors.selected
                                                            : statusColors[seat.status];

                                                        return (
                                                            <button
                                                                key={seat.id}
                                                                onClick={() => toggleSeat(seat)}
                                                                disabled={
                                                                    seat.status !== "available" && !isSelected
                                                                }
                                                                title={`${seat.sectionName} Row ${seat.row} Seat ${seat.seatNumber} — $${seat.price}`}
                                                                className={`h-9 w-9 rounded-[5px] border text-[10px] font-semibold transition-all duration-150 ${statusClass}`}
                                                            >
                                                                {seat.seatNumber}
                                                            </button>
                                                        );
                                                    })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            );
                        })()}
                    </Card>
                </div>

                {/* Right sidebar — Selection summary (4 cols) */}
                <aside className="lg:col-span-4">
                    <div className="sticky top-24">
                        <Card className="p-6">
                            <div className="flex items-center gap-2 mb-5">
                                <ShoppingCart size={18} className="text-accent" />
                                <h2 className="text-base font-semibold text-ink">
                                    Your Selection
                                </h2>
                                {selectedSeats.length > 0 && (
                                    <Badge variant="accent" className="ml-auto">
                                        {selectedSeats.length}
                                    </Badge>
                                )}
                            </div>

                            {selectedSeats.length === 0 ? (
                                <div className="py-10 text-center">
                                    <Armchair
                                        size={40}
                                        weight="duotone"
                                        className="mx-auto text-ink-tertiary/40"
                                    />
                                    <p className="mt-3 text-sm text-ink-secondary">
                                        Click on available seats to select them.
                                    </p>
                                    <p className="text-xs text-ink-tertiary mt-1.5">
                                        Maximum 8 seats per transaction
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {selectedSeats.map((seat) => (
                                        <div
                                            key={seat.id}
                                            className="flex items-center justify-between py-2 border-b border-whisper last:border-0"
                                        >
                                            <div>
                                                <p className="text-sm font-medium text-ink">
                                                    {seat.sectionName}
                                                </p>
                                                <p className="text-xs text-ink-secondary">
                                                    Row {seat.row}, Seat {seat.seatNumber}
                                                </p>
                                            </div>
                                            <span className="text-sm font-bold text-ink tabular-nums">
                                                ${seat.price}
                                            </span>
                                        </div>
                                    ))}

                                    <div className="pt-3 flex items-center justify-between border-t border-whisper">
                                        <span className="text-sm font-medium text-ink-secondary">
                                            Total ({selectedSeats.length}{" "}
                                            {selectedSeats.length === 1 ? "seat" : "seats"})
                                        </span>
                                        <span className="text-xl font-bold text-ink tabular-nums">
                                            ${totalPrice}
                                        </span>
                                    </div>

                                    <Link href={`/checkout?event=${id}&seats=${Array.from(selected).join(",")}`} className="block pt-2">
                                        <Button size="lg" className="w-full">
                                            Proceed to Checkout
                                        </Button>
                                    </Link>
                                </div>
                            )}
                        </Card>
                    </div>
                </aside>
            </div>
        </div>
    );
}
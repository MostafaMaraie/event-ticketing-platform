import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
    CalendarBlank,
    MapPin,
    Clock,
    Users,
    Tag,
    ArrowLeft,
    ShareNetwork,
    Buildings,
    Rows,
} from "@phosphor-icons/react/dist/ssr";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card } from "../../components/ui/card";
import { mockEvents } from "@/lib/mock-data";
import { normalizeEvent } from "@/lib/normalize";
import type { Event } from "@/lib/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api/v1";

async function fetchEvent(id: string): Promise<Event | null> {
    try {
        const res = await fetch(`${API_BASE}/events/${encodeURIComponent(id)}`, {
            cache: "no-store",
        });
        if (!res.ok) return null;
        const json = await res.json();
        const data = json && json.success && json.data ? json.data : json;
        return normalizeEvent(data as Record<string, unknown>);
    } catch {
        return null;
    }
}

export default async function EventDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    /* Try real API first, fallback to mock */
    let event = await fetchEvent(id);
    if (!event) {
        event = mockEvents.find((e) => e.id === id) ?? null;
    }

    if (!event) return notFound();

    const totalSeats = event.totalSeats || 0;
    const availableSeats = event.availableSeats || 0;
    const percentSold = totalSeats > 0
        ? Math.round(((totalSeats - availableSeats) / totalSeats) * 100)
        : 0;
    const isAlmostSoldOut = availableSeats < 100 && availableSeats > 0;

    return (
        <div className="mx-auto max-w-7xl px-6 py-10">
            {/* Back link */}
            <Link
                href="/events"
                className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors mb-6"
            >
                <ArrowLeft size={16} />
                Back to events
            </Link>

            <div className="grid lg:grid-cols-12 gap-10">
                {/* Left column — Image + description (8 cols) */}
                <div className="lg:col-span-8 space-y-8">
                    {/* Hero image */}
                    <div className="relative rounded-2xl overflow-hidden aspect-[16/9] shadow-elevated ring-1 ring-black/[0.04]">
                        <Image
                            src={event.imageUrl || "/placeholder-event.svg"}
                            alt={event.title}
                            fill
                            priority
                            className="object-cover"
                            sizes="(max-width: 1024px) 100vw, 66vw"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/5 to-transparent" />
                    </div>

                    {/* Title + meta */}
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-3">
                            <Badge variant="accent">{event.category}</Badge>
                            {isAlmostSoldOut && (
                                <Badge variant="danger">
                                    <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-400 pulse-dot mr-1" />
                                    Almost Sold Out
                                </Badge>
                            )}
                        </div>

                        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-ink leading-tight" style={{ fontFamily: "var(--font-display)" }}>
                            {event.title}
                        </h1>

                        <div className="mt-4 flex flex-wrap gap-5 text-sm text-ink-secondary">
                            <span className="flex items-center gap-1.5">
                                <CalendarBlank size={16} weight="duotone" className="text-accent" />
                                {new Date(event.date || event.startDate || event.createdAt).toLocaleDateString("en-US", {
                                    weekday: "long",
                                    month: "long",
                                    day: "numeric",
                                    year: "numeric",
                                })}
                            </span>
                            <span className="flex items-center gap-1.5">
                                <Clock size={16} weight="duotone" className="text-accent" />
                                {event.time || (event.startDate && new Date(event.startDate).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })) || ""}
                            </span>
                            {event.venue && (
                                <span className="flex items-center gap-1.5">
                                    <MapPin size={16} weight="duotone" className="text-accent" />
                                    {event.venue.name}{event.venue.city ? `, ${event.venue.city}` : ""}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <h2 className="text-lg font-semibold text-ink mb-3" style={{ fontFamily: "var(--font-display)" }}>
                            About This Event
                        </h2>
                        <p className="text-[15px] leading-[1.7] text-ink-secondary">
                            {event.description}
                        </p>
                    </div>

                    {/* Venue info */}
                    {event.venue && (
                        <Card className="p-6">
                            <div className="flex items-center gap-2 mb-5">
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-light">
                                    <Buildings size={18} weight="duotone" className="text-accent" />
                                </div>
                                <h3 className="text-base font-semibold text-ink" style={{ fontFamily: "var(--font-display)" }}>
                                    Venue Details
                                </h3>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-6 text-sm">
                                <div className="space-y-1">
                                    <p className="font-semibold text-ink">{event.venue.name}</p>
                                    <p className="text-ink-secondary">{event.venue.address}</p>
                                    <p className="text-ink-secondary">
                                        {event.venue.city}{event.venue.state ? `, ${event.venue.state}` : ""},{" "}
                                        {event.venue.country}
                                    </p>
                                </div>
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2">
                                        <span className="text-ink-secondary flex items-center gap-1.5">
                                            <Users size={14} className="text-ink-tertiary" />
                                            Total Capacity
                                        </span>
                                        <span className="font-semibold text-ink">
                                            {(event.venue.capacity || event.venue.totalCapacity || 0).toLocaleString()}
                                        </span>
                                    </div>
                                    {(event.venue.sections?.length ?? 0) > 0 && (
                                        <div className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2">
                                            <span className="text-ink-secondary flex items-center gap-1.5">
                                                <Rows size={14} className="text-ink-tertiary" />
                                                Sections
                                            </span>
                                            <span className="font-semibold text-ink">
                                                {event.venue.sections!.length}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </Card>
                    )}
                </div>

                {/* Right column — Booking sidebar (4 cols) */}
                <aside className="lg:col-span-4">
                    <div className="sticky top-24 space-y-6">
                        <Card className="p-6 border-whisper">
                            <div className="space-y-5">
                                {/* Price */}
                                <div className="text-center pb-5 border-b border-whisper">
                                    <p className="text-xs uppercase tracking-wider text-ink-tertiary font-medium">
                                        Starting from
                                    </p>
                                    <p className="mt-1.5 text-4xl font-bold text-ink tracking-tight">
                                        ${event.basePrice ?? 0}
                                    </p>
                                    <p className="text-sm text-ink-secondary mt-0.5">per ticket</p>
                                </div>

                                {/* Availability bar */}
                                <div>
                                    <div className="flex items-center justify-between text-sm mb-2">
                                        <span className="flex items-center gap-1.5 text-ink-secondary">
                                            <Users size={15} />
                                            Availability
                                        </span>
                                        <span className="font-semibold text-ink">{percentSold}% sold</span>
                                    </div>
                                    <div className="h-2.5 rounded-full bg-canvas overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-500 ${percentSold > 85
                                                ? "bg-red-500"
                                                : percentSold > 60
                                                    ? "bg-amber-500"
                                                    : "bg-accent"
                                                }`}
                                            style={{ width: `${percentSold}%` }}
                                        />
                                    </div>
                                    <p className="mt-2 text-xs text-ink-tertiary">
                                        {availableSeats.toLocaleString()} of{" "}
                                        {totalSeats.toLocaleString()} seats remaining
                                    </p>
                                </div>

                                {(event.venue?.sections?.length ?? 0) > 0 && (
                                    <div className="space-y-2">
                                        <p className="text-sm font-semibold text-ink">
                                            Sections & Pricing
                                        </p>
                                        {event.venue!.sections!.map((section) => {
                                            const sectionPrice = Math.round(
                                                (event.basePrice ?? 0) * section.priceMultiplier,
                                            );
                                            return (
                                                <div
                                                    key={section.id}
                                                    className="flex items-center justify-between rounded-xl border border-whisper px-3.5 py-2.5 text-sm hover:bg-canvas transition-colors"
                                                >
                                                    <span className="text-ink-secondary">{section.name}</span>
                                                    <span className="font-bold text-ink">${sectionPrice}</span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* CTA */}
                                <Link href={`/events/${event.id}/seats`} className="block">
                                    <Button size="lg" className="w-full">
                                        Select Seats
                                    </Button>
                                </Link>
                            </div>
                        </Card>

                        {/* Share */}
                        <button className="flex items-center gap-2 text-sm text-ink-secondary hover:text-ink transition-colors mx-auto">
                            <ShareNetwork size={16} />
                            Share this event
                        </button>
                    </div>
                </aside>
            </div>
        </div>
    );
}
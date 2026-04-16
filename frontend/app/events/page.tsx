"use client";

import { useState, useMemo, useEffect } from "react";
import {
    MagnifyingGlass,
    FunnelSimple,
    X,
    MusicNotes,
    CircleNotch,
} from "@phosphor-icons/react";
import { EventCard } from "../components/event-card";
import { Badge } from "../components/ui/badge";
import { mockEvents } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { normalizeEvent } from "@/lib/normalize";
import type { Event, EventCategory } from "@/lib/types";

const categories: { value: EventCategory | "all"; label: string }[] = [
    { value: "all", label: "All Events" },
    { value: "concert", label: "Concerts" },
    { value: "sports", label: "Sports" },
    { value: "theater", label: "Theater" },
    { value: "comedy", label: "Comedy" },
    { value: "conference", label: "Conferences" },
    { value: "festival", label: "Festivals" },
];

export default function EventsPage() {
    const [events, setEvents] = useState<Event[]>(mockEvents);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [activeCategory, setActiveCategory] = useState<EventCategory | "all">(
        "all",
    );

    /* Fetch real events on mount — fall back to mock data on failure */
    useEffect(() => {
        let cancelled = false;
        api.getEvents()
            .then((data) => {
                if (!cancelled && Array.isArray(data) && data.length > 0) {
                    setEvents((data as Record<string, unknown>[]).map(normalizeEvent));
                }
            })
            .catch(() => {
                /* silently keep mock data */
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, []);

    const filtered = useMemo(() => {
        let results = events;

        if (activeCategory !== "all") {
            results = results.filter((e) => e.category?.toLowerCase() === activeCategory);
        }

        if (search.trim()) {
            const q = search.toLowerCase();
            results = results.filter(
                (e) =>
                    e.title.toLowerCase().includes(q) ||
                    (e.venue?.name?.toLowerCase().includes(q) ?? false) ||
                    (e.venue?.city?.toLowerCase().includes(q) ?? false),
            );
        }

        return results;
    }, [search, activeCategory, events]);

    const hasFilters = activeCategory !== "all" || search.trim().length > 0;

    return (
        <div className="min-h-screen bg-background">
            {/* Hero Header */}
            <section className="relative pt-12 pb-16 overflow-hidden bg-ink">
                <div className="absolute inset-0 z-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1920&q=90"
                        alt=""
                        className="w-full h-full object-cover opacity-30"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/90 to-ink" />
                </div>

                <div className="relative z-10 mx-auto max-w-7xl px-6">
                    <div className="max-w-3xl">
                        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-dark border border-white/10 mb-6 backdrop-blur-xl">
                            <MusicNotes size={16} weight="fill" className="text-accent" />
                            <span className="text-sm font-bold uppercase tracking-wider text-white">
                                Upcoming Events
                            </span>
                        </div>
                        <h1 className="text-5xl md:text-6xl lg:text-7xl font-black text-white mb-5 leading-tight" style={{ fontFamily: "var(--font-display)" }}>
                            Discover Your Next
                            <span className="block bg-gradient-to-r from-accent via-accent-hover to-accent bg-clip-text text-transparent mt-2">
                                Experience
                            </span>
                        </h1>
                        <p className="text-lg text-white/70 leading-relaxed">
                            {events.length} carefully curated events at the world&apos;s most prestigious venues
                        </p>
                    </div>
                </div>
            </section>

            {/* Sticky Search & Filters Bar */}
            <div className="sticky top-18 z-40 glass border-b border-whisper/50 shadow-sm backdrop-blur-2xl">
                <div className="mx-auto max-w-7xl px-6 py-5">
                    <div className="flex flex-col lg:flex-row gap-4">
                        {/* Search Input */}
                        <div className="flex-1 relative group">
                            <MagnifyingGlass
                                size={20}
                                className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-tertiary group-focus-within:text-accent transition-colors pointer-events-none"
                            />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search events, venues, locations..."
                                className="w-full h-13 pl-12 pr-12 rounded-2xl bg-surface border-2 border-whisper focus:border-accent focus:ring-4 focus:ring-accent/10 text-ink placeholder:text-ink-tertiary transition-all outline-none font-medium"
                            />
                            {search && (
                                <button
                                    onClick={() => setSearch("")}
                                    className="absolute right-4 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink transition-colors"
                                >
                                    <X size={18} />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Category pills */}
                    <div className="mt-4 flex flex-wrap gap-2">
                        {categories.map((cat) => {
                            const active = activeCategory === cat.value;
                            return (
                                <button
                                    key={cat.value}
                                    onClick={() => setActiveCategory(cat.value)}
                                    className={`px-5 py-2 rounded-full text-sm font-semibold border transition-all duration-200 cursor-pointer ${active
                                        ? "bg-accent text-white border-accent shadow-sm"
                                        : "bg-surface text-ink-tertiary border-whisper hover:text-ink hover:border-accent/30"
                                        }`}
                                >
                                    {cat.label}
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Results */}
            <div className="mx-auto max-w-7xl px-6 py-10">
                {/* Active filter badges + result count */}
                <div className="mb-8 flex flex-wrap items-center gap-3">
                    {hasFilters && (
                        <>
                            {activeCategory !== "all" && (
                                <Badge variant="accent">
                                    {activeCategory}
                                    <button onClick={() => setActiveCategory("all")} className="ml-1.5 hover:opacity-70">
                                        <X size={12} />
                                    </button>
                                </Badge>
                            )}
                            {search && (
                                <Badge variant="default">
                                    &ldquo;{search}&rdquo;
                                    <button onClick={() => setSearch("")} className="ml-1.5 hover:opacity-70">
                                        <X size={12} />
                                    </button>
                                </Badge>
                            )}
                            <span className="text-xs text-ink-tertiary">·</span>
                        </>
                    )}
                    <div className="flex items-center gap-1.5 text-sm text-ink-tertiary">
                        <FunnelSimple size={14} />
                        <span>
                            Showing {filtered.length} of {events.length} events
                        </span>
                    </div>
                </div>

                {filtered.length > 0 ? (
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filtered.map((event) => (
                            <EventCard key={event.id} event={event} />
                        ))}
                    </div>
                ) : (
                    <div className="py-32 text-center">
                        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-light">
                            <MusicNotes size={28} weight="duotone" className="text-accent" />
                        </div>
                        <p className="text-xl font-bold text-ink" style={{ fontFamily: "var(--font-display)" }}>
                            No events found
                        </p>
                        <p className="mt-2 text-base text-ink-secondary max-w-sm mx-auto">
                            Try adjusting your search or filters to discover more experiences.
                        </p>
                        <button
                            onClick={() => {
                                setSearch("");
                                setActiveCategory("all");
                            }}
                            className="mt-6 text-sm font-semibold text-accent hover:text-accent-hover transition-colors"
                        >
                            Clear all filters
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
}
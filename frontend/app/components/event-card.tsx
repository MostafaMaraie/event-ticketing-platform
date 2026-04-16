import Link from "next/link";
import Image from "next/image";
import {
    MapPin,
    CalendarBlank,
    Tag,
} from "@phosphor-icons/react/dist/ssr";
import { Badge } from "./ui/badge";
import type { Event } from "@/lib/types";

const categoryColors: Record<string, string> = {
    concert: "accent",
    sports: "success",
    theater: "warning",
    comedy: "danger",
    conference: "default",
    festival: "accent",
    other: "default",
};

export function EventCard({ event }: { event: Event }) {
    const spotsLeft = event.availableSeats ?? 0;
    const almostSoldOut = spotsLeft > 0 && spotsLeft < 100;
    const dateObj = new Date(event.date || event.startDate || event.createdAt);
    const shortMonth = dateObj.toLocaleDateString("en-US", { month: "short" });
    const dayNum = dateObj.getDate();

    return (
        <Link href={`/events/${event.id}`} className="group block">
            <article className="rounded-2xl border border-whisper bg-surface overflow-hidden shadow-card transition-all duration-500 group-hover:shadow-luxury group-hover:-translate-y-1 group-hover:border-transparent">
                {/* Image */}
                <div className="relative h-56 overflow-hidden">
                    <Image
                        src={event.imageUrl || "/placeholder-event.svg"}
                        alt={event.title}
                        fill
                        className="object-cover transition-transform duration-700 group-hover:scale-110"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-black/10 to-transparent" />

                    {/* Category badge */}
                    <div className="absolute top-3.5 left-3.5">
                        <Badge variant={categoryColors[event.category] as "accent" | "success" | "warning" | "danger" | "default"}>
                            {event.category}
                        </Badge>
                    </div>

                    {almostSoldOut && (
                        <div className="absolute top-3.5 right-3.5">
                            <Badge variant="danger">
                                <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-400 pulse-dot mr-1" />
                                Almost Sold Out
                            </Badge>
                        </div>
                    )}

                    {/* Date chip — bottom right of image */}
                    <div className="absolute bottom-3.5 right-3.5">
                        <div className="flex flex-col items-center glass rounded-xl px-3 py-2 shadow-sm border border-white/20">
                            <span className="text-[10px] font-bold uppercase text-accent leading-none">
                                {shortMonth}
                            </span>
                            <span className="text-lg font-bold text-ink leading-tight">
                                {dayNum}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Content */}
                <div className="p-5">
                    <h3 className="text-base font-semibold text-ink leading-snug line-clamp-1 group-hover:text-accent transition-colors" style={{ fontFamily: 'var(--font-display)' }}>
                        {event.title}
                    </h3>

                    <div className="mt-3 flex flex-col gap-1.5">
                        <div className="flex items-center gap-1.5 text-sm text-ink-secondary">
                            <CalendarBlank size={14} className="shrink-0 text-ink-tertiary" />
                            <span>
                                {dateObj.toLocaleDateString("en-US", {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                })}{" "}
                                · {event.time || (event.startDate && new Date(event.startDate).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })) || ""}
                            </span>
                        </div>

                        <div className="flex items-center gap-1.5 text-sm text-ink-secondary">
                            <MapPin size={14} className="shrink-0 text-ink-tertiary" />
                            <span className="truncate">
                                {event.venue?.name}{event.venue?.city ? `, ${event.venue.city}` : ""}
                            </span>
                        </div>
                    </div>

                    {/* Divider */}
                    <div className="mt-4 mb-3.5 border-t border-whisper" />

                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                            <Tag size={14} className="text-accent" />
                            <span className="text-sm font-bold text-ink">
                                From ${event.basePrice ?? 0}
                            </span>
                        </div>

                        <span className="text-xs text-ink-tertiary">
                            {spotsLeft > 0 ? `${spotsLeft.toLocaleString()} spots left` : ""}
                        </span>
                    </div>
                </div>
            </article>
        </Link>
    );
}

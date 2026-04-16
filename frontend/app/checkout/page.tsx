"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    CreditCard,
    Lock,
    CheckCircle,
    Ticket as TicketIcon,
    User,
    Tag,
    Check,
    SignIn,
} from "@phosphor-icons/react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { mockEvents, mockSeats } from "@/lib/mock-data";
import { api } from "@/lib/api";
import { normalizeEvent, normalizeSeat } from "@/lib/normalize";
import { useAuth } from "@/lib/auth-context";
import type { Event, EventSeat } from "@/lib/types";

const steps = [
    { key: "contact", label: "Contact", icon: User },
    { key: "payment", label: "Payment", icon: CreditCard },
    { key: "confirm", label: "Confirm", icon: Check },
] as const;

export default function CheckoutPage() {
    return (
        <Suspense
            fallback={
                <div className="mx-auto max-w-lg px-6 py-24 text-center text-ink-secondary">
                    Loading checkout…
                </div>
            }
        >
            <CheckoutContent />
        </Suspense>
    );
}

function CheckoutContent() {
    const searchParams = useSearchParams();
    const eventId = searchParams.get("event") || "";
    const seatIds = searchParams.get("seats")?.split(",").filter(Boolean) || [];

    const { user, loading: authLoading } = useAuth();
    const [step, setStep] = useState<"form" | "success">("form");
    const [paying, setPaying] = useState(false);
    const [error, setError] = useState("");

    /* Resolve event + seats (try API, fallback to mock) */
    const [event, setEvent] = useState<Event | undefined>(
        mockEvents.find((e) => e.id === eventId),
    );
    const [selectedSeats, setSelectedSeats] = useState<EventSeat[]>([]);

    useEffect(() => {
        if (!eventId) return;
        api.getEvent(eventId)
            .then((data) => { if (data) setEvent(normalizeEvent(data as Record<string, unknown>)); })
            .catch(() => { });
    }, [eventId]);

    /* Resolve seats — try real API first, fall back to mock */
    useEffect(() => {
        if (!eventId || seatIds.length === 0) return;

        api.getEventSeats(eventId)
            .then((data) => {
                if (Array.isArray(data)) {
                    const apiSeats = (data as Record<string, unknown>[]).map(normalizeSeat);
                    const matched = apiSeats.filter((s) => seatIds.includes(s.id));
                    if (matched.length > 0) {
                        setSelectedSeats(matched);
                        return;
                    }
                }
                /* If API seats didn't match, try mock seats */
                const allSeats = mockSeats[eventId] || [];
                const matched = allSeats.filter((s) => seatIds.includes(s.id));
                setSelectedSeats(matched.length > 0 ? matched : allSeats.slice(0, 2));
            })
            .catch(() => {
                /* Fallback to mock */
                const allSeats = mockSeats[eventId] || [];
                const matched = allSeats.filter((s) => seatIds.includes(s.id));
                setSelectedSeats(matched.length > 0 ? matched : allSeats.slice(0, 2));
            });
    }, [eventId]);

    const subtotal = selectedSeats.reduce((s, seat) => s + seat.price, 0);
    const fee = Math.round(subtotal * 0.05);
    const total = subtotal + fee;

    async function handlePay() {
        setError("");
        setPaying(true);

        const token = localStorage.getItem("tv_access_token");
        if (!token) {
            setError("Please sign in to complete your purchase.");
            setPaying(false);
            return;
        }
        if (seatIds.length === 0) {
            setError("No seats selected. Please go back and select seats.");
            setPaying(false);
            return;
        }

        try {
            /* 1. Create reservation */
            const reservation = await api.createReservation(
                { eventId, eventSeatIds: seatIds },
                token,
            ) as { id: string };

            /* 2. Process payment */
            await api.createPayment(
                {
                    reservationId: reservation.id,
                    idempotencyKey: crypto.randomUUID(),
                },
                token,
            );

            setStep("success");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Payment failed. Please try again.",
            );
        } finally {
            setPaying(false);
        }
    }

    if (step === "success") {
        return (
            <div className="mx-auto max-w-lg px-6 py-24 text-center">
                {/* Animated success ring */}
                <div className="relative mx-auto h-20 w-20">
                    <div className="absolute inset-0 rounded-full bg-success/10 animate-ping" />
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-success/15">
                        <CheckCircle size={44} weight="duotone" className="text-success" />
                    </div>
                </div>
                <h1 className="mt-8 text-2xl font-bold text-ink tracking-tight" style={{ fontFamily: "var(--font-display)" }}>
                    Booking Confirmed!
                </h1>
                <p className="mt-3 text-[15px] text-ink-secondary max-w-sm mx-auto leading-relaxed">
                    Your tickets for <span className="font-medium text-ink">{event?.title}</span> have been secured.
                    Check your email for the QR codes, or view them in My Tickets.
                </p>

                {/* Ticket preview */}
                <div className="mt-8 rounded-2xl border border-whisper bg-surface p-5 text-left max-w-sm mx-auto">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold uppercase tracking-widest text-accent">
                            TicketVault
                        </span>
                        <Badge variant="success">Confirmed</Badge>
                    </div>
                    <p className="text-sm font-semibold text-ink">{event?.title}</p>
                    <p className="text-xs text-ink-secondary mt-1">
                        {(event?.startDate || event?.date) && new Date(event.startDate || event.date!).toLocaleDateString("en-US", {
                            month: "long",
                            day: "numeric",
                            year: "numeric",
                        })}{" "}
                        · {event?.time || (event?.startDate && new Date(event.startDate).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }))}
                    </p>
                    <div className="mt-3 pt-3 border-t border-dashed border-whisper flex items-center justify-between text-sm">
                        <span className="text-ink-secondary">
                            {selectedSeats.length} seats
                        </span>
                        <span className="font-bold text-ink">${total}</span>
                    </div>
                </div>

                <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                    <Link href="/my-tickets">
                        <Button>
                            <TicketIcon size={18} />
                            View My Tickets
                        </Button>
                    </Link>
                    <Link href="/events">
                        <Button variant="secondary">Browse More Events</Button>
                    </Link>
                </div>
            </div>
        );
    }

    if (!event) {
        return (
            <div className="mx-auto max-w-lg px-6 py-24 text-center">
                <p className="text-ink-secondary">No event selected.</p>
                <Link href="/events" className="mt-4 inline-block">
                    <Button variant="secondary">Browse Events</Button>
                </Link>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-7xl px-6 py-10">
            <Link
                href={`/events/${eventId}/seats`}
                className="inline-flex items-center gap-1.5 text-sm text-ink-secondary hover:text-ink transition-colors mb-6"
            >
                <ArrowLeft size={16} />
                Back to events
            </Link>

            <h1 className="text-2xl font-bold tracking-tight text-ink" style={{ fontFamily: "var(--font-display)" }}>Checkout</h1>
            <p className="mt-1 text-sm text-ink-secondary">
                Complete your booking for {event.title}
            </p>

            {/* Progress steps */}
            <div className="mt-8 mb-10 flex items-center gap-0">
                {steps.map((s, i) => {
                    const isActive = i <= 1; // Contact & Payment active in form state
                    const isComplete = i === 0; // Contact "complete" visually
                    return (
                        <div key={s.key} className="flex items-center">
                            <div className="flex items-center gap-2">
                                <div
                                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition-colors ${isComplete
                                        ? "bg-accent text-white"
                                        : isActive
                                            ? "bg-accent/15 text-accent border-2 border-accent"
                                            : "bg-canvas text-ink-tertiary border border-whisper"
                                        }`}
                                >
                                    {isComplete ? (
                                        <Check size={14} weight="bold" />
                                    ) : (
                                        i + 1
                                    )}
                                </div>
                                <span
                                    className={`text-sm font-medium hidden sm:inline ${isActive ? "text-ink" : "text-ink-tertiary"
                                        }`}
                                >
                                    {s.label}
                                </span>
                            </div>
                            {i < steps.length - 1 && (
                                <div
                                    className={`mx-3 h-px w-10 sm:w-16 ${isComplete ? "bg-accent" : "bg-whisper"
                                        }`}
                                />
                            )}
                        </div>
                    );
                })}
            </div>

            <div className="grid lg:grid-cols-12 gap-8">
                {/* Form column (7 cols) */}
                <div className="lg:col-span-7 space-y-8">
                    {/* Contact */}
                    <Card className="p-6">
                        <div className="flex items-center gap-2 mb-5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-white text-xs font-bold">
                                <Check size={12} weight="bold" />
                            </div>
                            <h2 className="text-base font-semibold text-ink">
                                Contact Information
                            </h2>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <Input label="First Name" placeholder="John" />
                            <Input label="Last Name" placeholder="Doe" />
                            <Input
                                label="Email"
                                type="email"
                                placeholder="john@example.com"
                                className="sm:col-span-2"
                            />
                        </div>
                    </Card>

                    {/* Payment */}
                    <Card className="p-6 ring-2 ring-accent/20">
                        <div className="flex items-center gap-2 mb-5">
                            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/15 text-accent text-xs font-bold border-2 border-accent">
                                2
                            </div>
                            <h2 className="text-base font-semibold text-ink">
                                Payment Details
                            </h2>
                            <Lock size={14} className="text-ink-tertiary ml-auto" />
                        </div>
                        <div className="space-y-4">
                            <Input
                                label="Card Number"
                                placeholder="4242 4242 4242 4242"
                                maxLength={19}
                            />
                            <div className="grid grid-cols-2 gap-4">
                                <Input label="Expiry" placeholder="MM / YY" />
                                <Input label="CVC" placeholder="123" maxLength={4} />
                            </div>
                            <Input label="Cardholder Name" placeholder="John Doe" />
                        </div>
                    </Card>

                    {/* Promo code */}
                    <Card className="p-6">
                        <div className="flex items-center gap-2 mb-4">
                            <Tag size={18} weight="duotone" className="text-accent" />
                            <h2 className="text-base font-semibold text-ink">
                                Promo Code
                            </h2>
                        </div>
                        <div className="flex gap-3">
                            <div className="flex-1">
                                <Input placeholder="Enter promo code" />
                            </div>
                            <Button variant="secondary" className="shrink-0 self-end">
                                Apply
                            </Button>
                        </div>
                    </Card>
                </div>

                {/* Order summary (5 cols) */}
                <aside className="lg:col-span-5">
                    <div className="sticky top-24">
                        <Card className="p-6">
                            <h2 className="text-base font-semibold text-ink mb-5">
                                Order Summary
                            </h2>

                            <div className="space-y-3">
                                <div className="flex items-start gap-3 pb-4 border-b border-whisper">
                                    <div className="flex-1">
                                        <p className="font-semibold text-ink text-sm">
                                            {event.title}
                                        </p>
                                        <p className="text-xs text-ink-secondary mt-0.5">
                                            {new Date(event.startDate || event.date!).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}{" "}
                                            · {event.time || (event.startDate && new Date(event.startDate).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }))}
                                        </p>
                                        <p className="text-xs text-ink-secondary">
                                            {event.venue?.name}{event.venue?.city ? `, ${event.venue.city}` : ""}
                                        </p>
                                    </div>
                                    <Badge variant="accent">
                                        {selectedSeats.length} seats
                                    </Badge>
                                </div>

                                {selectedSeats.map((seat, i) => (
                                    <div
                                        key={i}
                                        className="flex items-center justify-between text-sm"
                                    >
                                        <span className="text-ink-secondary">
                                            {seat.sectionName || seat.section} · Row {seat.row} · Seat {seat.seatNumber ?? seat.number}
                                        </span>
                                        <span className="font-medium text-ink tabular-nums">
                                            ${seat.price}
                                        </span>
                                    </div>
                                ))}

                                <div className="pt-3 border-t border-whisper space-y-2">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-ink-secondary">Subtotal</span>
                                        <span className="text-ink tabular-nums">${subtotal}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-ink-secondary">Service Fee (5%)</span>
                                        <span className="text-ink tabular-nums">${fee}</span>
                                    </div>
                                    <div className="flex justify-between text-base font-bold pt-3 border-t border-whisper">
                                        <span className="text-ink">Total</span>
                                        <span className="text-ink tabular-nums">${total}</span>
                                    </div>
                                </div>
                            </div>

                            {error && (
                                <div className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm text-danger">
                                    {error}
                                </div>
                            )}

                            <Button
                                size="lg"
                                className="w-full mt-6"
                                loading={paying}
                                onClick={handlePay}
                            >
                                <Lock size={16} />
                                Pay ${total}
                            </Button>

                            <p className="mt-3 text-center text-xs text-ink-tertiary flex items-center justify-center gap-1">
                                <Lock size={11} />
                                Secure payment processed via TicketVault
                            </p>
                        </Card>
                    </div>
                </aside>
            </div>
        </div>
    );
}
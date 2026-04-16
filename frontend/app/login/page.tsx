"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ticket, Lock } from "@phosphor-icons/react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
    const router = useRouter();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");

        const form = new FormData(e.currentTarget);
        const email = (form.get("email") as string).trim();
        const password = form.get("password") as string;

        setLoading(true);
        try {
            await login(email, password);
            router.push("/events");
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Invalid email or password",
            );
        } finally {
            setLoading(false);
        }
    }

    return (
        <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-6 py-16">
            <div className="w-full max-w-sm">
                {/* Logo */}
                <div className="flex items-center gap-2 mb-8">
                    <Ticket size={28} weight="duotone" className="text-accent" />
                    <span className="text-lg font-semibold tracking-tight text-ink">
                        TicketVault
                    </span>
                </div>

                <h1 className="text-2xl font-bold text-ink" style={{ fontFamily: "var(--font-display)" }}>Welcome back</h1>
                <p className="mt-1 text-sm text-ink-secondary">
                    Sign in to access your tickets and bookings.
                </p>

                <Card className="mt-8 p-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm text-danger">
                                {error}
                            </div>
                        )}

                        <Input
                            name="email"
                            label="Email"
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="email"
                            required
                        />
                        <Input
                            name="password"
                            label="Password"
                            type="password"
                            placeholder="••••••••"
                            autoComplete="current-password"
                            required
                        />

                        <div className="flex items-center justify-between text-sm">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-whisper text-accent focus:ring-accent"
                                />
                                <span className="text-ink-secondary">Remember me</span>
                            </label>
                            <button
                                type="button"
                                className="text-accent hover:text-accent-hover transition-colors"
                            >
                                Forgot password?
                            </button>
                        </div>

                        <Button size="lg" className="w-full" loading={loading}>
                            <Lock size={16} />
                            Sign In
                        </Button>
                    </form>
                </Card>

                <p className="mt-6 text-center text-sm text-ink-secondary">
                    Don&apos;t have an account?{" "}
                    <Link
                        href="/register"
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Create one
                    </Link>
                </p>
            </div>
        </div>
    );
}
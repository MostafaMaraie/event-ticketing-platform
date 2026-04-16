"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Ticket, Lock, CheckCircle } from "@phosphor-icons/react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Card } from "../components/ui/card";
import { useAuth } from "@/lib/auth-context";

export default function RegisterPage() {
    const router = useRouter();
    const { register } = useAuth();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [success, setSuccess] = useState(false);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setError("");
        setFieldErrors({});

        const form = new FormData(e.currentTarget);
        const firstName = (form.get("firstName") as string).trim();
        const lastName = (form.get("lastName") as string).trim();
        const email = (form.get("email") as string).trim();
        const password = form.get("password") as string;
        const confirmPassword = form.get("confirmPassword") as string;

        /* Client-side validation */
        const errors: Record<string, string> = {};
        if (password !== confirmPassword) {
            errors.confirmPassword = "Passwords do not match";
        }
        if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
            errors.password =
                "Must contain at least one uppercase letter, one lowercase letter, and one digit";
        }
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setLoading(true);
        try {
            await register({ email, password, firstName, lastName });
            setSuccess(true);
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Registration failed",
            );
        } finally {
            setLoading(false);
        }
    }

    if (success) {
        return (
            <div className="flex min-h-[calc(100vh-10rem)] items-center justify-center px-6 py-16">
                <div className="w-full max-w-sm text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15">
                        <CheckCircle
                            size={32}
                            weight="duotone"
                            className="text-success"
                        />
                    </div>
                    <h1 className="mt-5 text-xl font-bold text-ink" style={{ fontFamily: "var(--font-display)" }}>
                        Account Created
                    </h1>
                    <p className="mt-2 text-sm text-ink-secondary max-w-xs mx-auto">
                        Please check your email to verify your account, then sign in.
                    </p>
                    <Link href="/login" className="mt-6 inline-block">
                        <Button>Go to Sign In</Button>
                    </Link>
                </div>
            </div>
        );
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

                <h1 className="text-2xl font-bold text-ink" style={{ fontFamily: "var(--font-display)" }}>Create your account</h1>
                <p className="mt-1 text-sm text-ink-secondary">
                    Join TicketVault to discover and book events.
                </p>

                <Card className="mt-8 p-6">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        {error && (
                            <div className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm text-danger">
                                {error}
                            </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                            <Input
                                name="firstName"
                                label="First Name"
                                placeholder="John"
                                autoComplete="given-name"
                                required
                            />
                            <Input
                                name="lastName"
                                label="Last Name"
                                placeholder="Doe"
                                autoComplete="family-name"
                                required
                            />
                        </div>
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
                            placeholder="Min. 8 characters"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            error={fieldErrors.password}
                        />
                        <Input
                            name="confirmPassword"
                            label="Confirm Password"
                            type="password"
                            placeholder="Repeat password"
                            autoComplete="new-password"
                            minLength={8}
                            required
                            error={fieldErrors.confirmPassword}
                        />

                        <p className="text-[11px] text-ink-tertiary leading-relaxed">
                            Password must be 8+ characters with at least one uppercase,
                            one lowercase, and one digit.
                        </p>

                        <Button size="lg" className="w-full" loading={loading}>
                            <Lock size={16} />
                            Create Account
                        </Button>
                    </form>
                </Card>

                <p className="mt-6 text-center text-sm text-ink-secondary">
                    Already have an account?{" "}
                    <Link
                        href="/login"
                        className="font-medium text-accent hover:text-accent-hover transition-colors"
                    >
                        Sign in
                    </Link>
                </p>
            </div>
        </div>
    );
}
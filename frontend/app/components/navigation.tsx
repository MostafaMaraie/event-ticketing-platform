"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    Ticket,
    MagnifyingGlass,
    UserCircle,
    List,
    X,
    SignOut,
} from "@phosphor-icons/react";
import { useAuth } from "@/lib/auth-context";

const links = [
    { href: "/events", label: "Events" },
    { href: "/my-tickets", label: "My Tickets" },
];

export function Navigation() {
    const pathname = usePathname();
    const router = useRouter();
    const { user, loading: authLoading, logout } = useAuth();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [userMenuOpen, setUserMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    /* Close dropdown on outside click */
    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
                setUserMenuOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClick);
        return () => document.removeEventListener("mousedown", handleClick);
    }, []);

    function handleLogout() {
        logout();
        setUserMenuOpen(false);
        setMobileOpen(false);
        router.push("/");
    }

    return (
        <header className="sticky top-0 z-50 border-b border-whisper/50 bg-surface/80 backdrop-blur-xl shadow-xs">
            <nav className="mx-auto flex h-18 max-w-7xl items-center justify-between px-6">
                {/* Logo */}
                <Link href="/" className="flex items-center gap-2.5 group">
                    <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-sm group-hover:shadow-elevated transition-shadow duration-300">
                        <Ticket
                            size={22}
                            weight="duotone"
                            className="text-white"
                        />
                    </div>
                    <span className="text-xl font-bold tracking-tight text-ink" style={{ fontFamily: 'var(--font-display)' }}>
                        TicketVault
                    </span>
                </Link>

                {/* Desktop links */}
                <ul className="hidden md:flex items-center gap-1">
                    {links.map(({ href, label }) => {
                        const active = pathname.startsWith(href);
                        return (
                            <li key={href}>
                                <Link
                                    href={href}
                                    className={`relative px-4 py-2 text-sm font-medium rounded-xl transition-colors ${active ? "text-ink" : "text-ink-tertiary hover:text-ink"
                                        }`}
                                >
                                    {label}
                                    {active && (
                                        <motion.span
                                            layoutId="nav-indicator"
                                            className="absolute inset-x-2 -bottom-[17px] h-[2px] bg-accent rounded-full"
                                            transition={{
                                                type: "spring",
                                                stiffness: 380,
                                                damping: 30,
                                            }}
                                        />
                                    )}
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                {/* Right side */}
                <div className="hidden md:flex items-center gap-3">
                    <Link
                        href="/events"
                        className="flex items-center gap-1.5 text-sm text-ink-tertiary hover:text-ink transition-colors"
                    >
                        <MagnifyingGlass size={18} />
                        <span>Search</span>
                    </Link>

                    {authLoading ? (
                        <div className="h-10 w-24 rounded-xl bg-whisper/60 animate-pulse" />
                    ) : user ? (
                        /* Logged-in menu */
                        <div className="relative" ref={menuRef}>
                            <button
                                onClick={() => setUserMenuOpen((o) => !o)}
                                className="flex items-center gap-2 h-10 px-3.5 text-sm font-medium rounded-xl border border-whisper bg-surface hover:bg-canvas hover:border-accent/30 transition-all"
                            >
                                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/10 text-accent text-xs font-bold">
                                    {user.firstName[0]}
                                </div>
                                <span className="max-w-[100px] truncate">
                                    {user.firstName}
                                </span>
                            </button>

                            <AnimatePresence>
                                {userMenuOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 4 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: 4 }}
                                        transition={{ duration: 0.15 }}
                                        className="absolute right-0 mt-2 w-56 rounded-2xl border border-whisper bg-surface shadow-premium py-1.5 z-50"
                                    >
                                        <div className="px-4 py-3 border-b border-whisper">
                                            <p className="text-sm font-semibold text-ink truncate">
                                                {user.firstName} {user.lastName}
                                            </p>
                                            <p className="text-xs text-ink-tertiary truncate">
                                                {user.email}
                                            </p>
                                        </div>
                                        <Link
                                            href="/my-tickets"
                                            onClick={() => setUserMenuOpen(false)}
                                            className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
                                        >
                                            <Ticket size={16} />
                                            My Tickets
                                        </Link>
                                        {(user.role === "ADMIN" || user.role === "SUPER_ADMIN") && (
                                            <Link
                                                href="/admin"
                                                onClick={() => setUserMenuOpen(false)}
                                                className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
                                            >
                                                <UserCircle size={16} />
                                                Admin Panel
                                            </Link>
                                        )}
                                        <button
                                            onClick={handleLogout}
                                            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-danger hover:bg-danger-light transition-colors"
                                        >
                                            <SignOut size={16} />
                                            Sign Out
                                        </button>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    ) : (
                        <Link
                            href="/login"
                            className="flex items-center gap-2 h-10 px-5 text-sm font-medium rounded-xl bg-accent text-white hover:bg-accent-hover shadow-sm hover:shadow-elevated transition-all"
                        >
                            <UserCircle size={18} />
                            <span>Sign In</span>
                        </Link>
                    )}
                </div>

                {/* Mobile hamburger */}
                <button
                    onClick={() => setMobileOpen(!mobileOpen)}
                    className="md:hidden p-2 text-ink-tertiary hover:text-ink"
                    aria-label="Toggle menu"
                >
                    {mobileOpen ? <X size={22} /> : <List size={22} />}
                </button>
            </nav>

            {/* Mobile drawer */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden md:hidden border-t border-whisper/50 bg-surface/95 backdrop-blur-xl"
                    >
                        <div className="px-6 py-4 space-y-1">
                            {links.map(({ href, label }) => (
                                <Link
                                    key={href}
                                    href={href}
                                    onClick={() => setMobileOpen(false)}
                                    className={`block px-4 py-3 rounded-xl text-sm font-medium ${pathname.startsWith(href)
                                        ? "bg-accent-light text-accent"
                                        : "text-ink-tertiary hover:text-ink hover:bg-canvas"
                                        }`}
                                >
                                    {label}
                                </Link>
                            ))}
                            <div className="pt-3 border-t border-whisper mt-3">
                                {user ? (
                                    <>
                                        <div className="px-4 py-2.5 mb-1">
                                            <p className="text-sm font-semibold text-ink">
                                                {user.firstName} {user.lastName}
                                            </p>
                                            <p className="text-xs text-ink-tertiary">{user.email}</p>
                                        </div>
                                        <button
                                            onClick={handleLogout}
                                            className="block w-full text-left px-4 py-3 text-sm font-medium text-danger hover:bg-danger-light rounded-xl"
                                        >
                                            Sign Out
                                        </button>
                                    </>
                                ) : (
                                    <Link
                                        href="/login"
                                        onClick={() => setMobileOpen(false)}
                                        className="block px-4 py-3 text-sm font-medium text-ink-tertiary hover:text-ink"
                                    >
                                        Sign In
                                    </Link>
                                )}
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </header>
    );
}

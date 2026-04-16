"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
    ChartBar,
    CalendarBlank,
    Buildings,
    ArrowLeft,
} from "@phosphor-icons/react";

const adminLinks = [
    { href: "/admin", label: "Dashboard", icon: ChartBar, exact: true },
    { href: "/admin/events", label: "Events", icon: CalendarBlank, exact: false },
    { href: "/admin/venues", label: "Venues", icon: Buildings, exact: false },
];

export default function AdminLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const pathname = usePathname();

    return (
        <div className="mx-auto max-w-7xl px-6 py-8">
            {/* Top bar */}
            <div className="flex items-center justify-between mb-8 pb-6 border-b border-whisper">
                <div>
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs text-ink-tertiary hover:text-ink-secondary transition-colors mb-2"
                    >
                        <ArrowLeft size={12} />
                        Back to site
                    </Link>
                    <h1 className="text-xl font-bold tracking-tight text-ink" style={{ fontFamily: "var(--font-display)" }}>
                        Admin Panel
                    </h1>
                </div>

                <nav className="flex items-center gap-1 bg-canvas rounded-xl p-1 border border-whisper">
                    {adminLinks.map(({ href, label, icon: Icon, exact }) => {
                        const isActive = exact
                            ? pathname === href
                            : pathname.startsWith(href);
                        return (
                            <Link
                                key={href}
                                href={href}
                                className={`flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-xl transition-colors ${isActive
                                    ? "bg-surface text-ink shadow-sm"
                                    : "text-ink-secondary hover:text-ink hover:bg-surface/50"
                                    }`}
                            >
                                <Icon
                                    size={16}
                                    weight={isActive ? "duotone" : "regular"}
                                    className={isActive ? "text-accent" : ""}
                                />
                                <span className="hidden sm:inline">{label}</span>
                            </Link>
                        );
                    })}
                </nav>
            </div>

            {children}
        </div>
    );
}
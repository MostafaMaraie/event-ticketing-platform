import Link from "next/link";
import { Ticket } from "@phosphor-icons/react/dist/ssr";

const footerLinks = [
    {
        heading: "Explore",
        links: [
            { href: "/events", label: "Browse Events" },
            { href: "/events?category=concert", label: "Concerts" },
            { href: "/events?category=sports", label: "Sports" },
            { href: "/events?category=theater", label: "Theater" },
        ],
    },
    {
        heading: "Account",
        links: [
            { href: "/my-tickets", label: "My Tickets" },
            { href: "/login", label: "Sign In" },
            { href: "/register", label: "Create Account" },
        ],
    },
];

export function Footer() {
    return (
        <footer className="bg-ink text-surface relative overflow-hidden">
            {/* Decorative Elements */}
            <div className="absolute inset-0 opacity-5 pointer-events-none">
                <div className="absolute top-0 left-1/4 w-96 h-96 bg-accent rounded-full blur-3xl" />
                <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent rounded-full blur-3xl" />
            </div>

            <div className="relative mx-auto max-w-7xl px-6 py-20">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-10">
                    {/* Brand column */}
                    <div className="col-span-2 md:col-span-2">
                        <Link href="/" className="inline-flex items-center gap-2.5">
                            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-accent to-accent-hover flex items-center justify-center shadow-sm">
                                <Ticket size={22} weight="duotone" className="text-white" />
                            </div>
                            <span className="text-2xl font-bold tracking-tight" style={{ fontFamily: 'var(--font-display)' }}>
                                TicketVault
                            </span>
                        </Link>
                        <p className="mt-4 max-w-md text-base leading-relaxed text-surface/60">
                            Your gateway to the world&apos;s most extraordinary live experiences.
                            Premium events, world-class venues, unforgettable moments.
                        </p>
                    </div>

                    {footerLinks.map((group) => (
                        <div key={group.heading}>
                            <h4 className="text-sm font-bold uppercase tracking-wider text-surface/80 mb-5">
                                {group.heading}
                            </h4>
                            <ul className="space-y-3">
                                {group.links.map((link) => (
                                    <li key={link.href}>
                                        <Link
                                            href={link.href}
                                            className="text-sm text-surface/50 hover:text-accent transition-colors"
                                        >
                                            {link.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>

                <div className="mt-14 pt-8 border-t border-surface/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-sm text-surface/40">
                        &copy; {new Date().getFullYear()} TicketVault. All rights reserved.
                    </p>
                    <p className="text-sm text-surface/40">
                        NestJS &middot; Next.js &middot; PostgreSQL &middot; Redis
                    </p>
                </div>
            </div>
        </footer>
    );
}

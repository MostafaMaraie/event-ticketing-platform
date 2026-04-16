"use client";

import Link from "next/link";
import Image from "next/image";
import { motion, useScroll, useTransform } from "framer-motion";
import {
    ArrowRight,
    Lightning as Zap,
    Star,
    Ticket,
    Users,
} from "@phosphor-icons/react";

const stats = [
    { value: "500K+", label: "Tickets Sold", Icon: Star },
    { value: "50+", label: "Premium Venues", Icon: Ticket },
    { value: "1M+", label: "Happy Guests", Icon: Users },
];

export function HeroClient() {
    const { scrollY } = useScroll();
    const heroOpacity = useTransform(scrollY, [0, 300], [1, 0]);
    const heroScale = useTransform(scrollY, [0, 300], [1, 0.95]);

    return (
        <section className="relative min-h-[90vh] flex items-center overflow-hidden bg-ink">
            {/* Background with parallax */}
            <motion.div
                style={{ opacity: heroOpacity, scale: heroScale }}
                className="absolute inset-0 z-0"
            >
                <Image
                    src="https://images.unsplash.com/photo-1540039155733-5bb30b53aa14?w=1920&q=90"
                    alt="Concert crowd"
                    fill
                    priority
                    className="object-cover"
                    sizes="100vw"
                />
                <div className="absolute inset-0 bg-gradient-to-b from-ink/60 via-ink/70 to-ink" />
                <div className="absolute inset-0 bg-gradient-to-r from-ink via-transparent to-ink/80" />
            </motion.div>

            {/* Grain */}
            <div className="absolute inset-0 z-10 grain opacity-40" />

            {/* Content */}
            <div className="relative z-20 mx-auto max-w-7xl px-6 py-24">
                <div className="max-w-4xl">
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-dark border border-white/10 mb-8 backdrop-blur-xl"
                    >
                        <Zap size={16} weight="fill" className="text-accent" />
                        <span className="text-sm font-semibold text-white">Premium Live Experiences</span>
                    </motion.div>

                    <motion.h1
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.3 }}
                        className="text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-black tracking-tight text-white mb-6 leading-[1.1]"
                        style={{ fontFamily: "var(--font-display)" }}
                    >
                        Where Moments
                        <span className="block bg-gradient-to-r from-accent via-accent-hover to-accent bg-clip-text text-transparent mt-2">
                            Become Memories
                        </span>
                    </motion.h1>

                    <motion.p
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.4 }}
                        className="text-lg md:text-xl lg:text-2xl text-white/80 max-w-2xl leading-relaxed mb-12"
                    >
                        Curated experiences at the world&apos;s most prestigious venues.
                        From sold-out concerts to championship games—your next unforgettable night starts here.
                    </motion.p>

                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.5 }}
                        className="flex flex-col sm:flex-row items-start gap-4"
                    >
                        <Link
                            href="/events"
                            className="group relative inline-flex items-center gap-3 px-10 h-14 lg:h-16 rounded-full bg-gradient-to-r from-accent to-accent-hover text-white font-bold text-base lg:text-lg hover:shadow-luxury transition-all duration-300 overflow-hidden"
                        >
                            <span className="relative z-10">Explore Events</span>
                            <ArrowRight size={22} weight="bold" className="relative z-10 group-hover:translate-x-1 transition-transform duration-300" />
                            <div className="absolute inset-0 bg-white/20 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-300" />
                        </Link>
                        <a
                            href="#featured"
                            className="inline-flex items-center gap-3 px-10 h-14 lg:h-16 rounded-full glass-dark border border-white/20 text-white font-semibold text-base lg:text-lg hover:bg-white/10 transition-all duration-300 backdrop-blur-xl"
                        >
                            Featured This Week
                        </a>
                    </motion.div>

                    {/* Stats */}
                    <motion.div
                        initial={{ opacity: 0, y: 30 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.8, delay: 0.6 }}
                        className="flex flex-wrap gap-10 lg:gap-12 mt-16 lg:mt-20 pt-10 lg:pt-12 border-t border-white/10"
                    >
                        {stats.map((stat) => (
                            <div key={stat.label} className="flex items-center gap-3">
                                <div className="w-11 h-11 lg:w-12 lg:h-12 rounded-full bg-accent/20 flex items-center justify-center backdrop-blur-xl">
                                    <stat.Icon size={22} weight="fill" className="text-accent" />
                                </div>
                                <div>
                                    <div className="text-2xl lg:text-3xl font-bold text-white" style={{ fontFamily: "var(--font-display)" }}>{stat.value}</div>
                                    <div className="text-sm text-white/60">{stat.label}</div>
                                </div>
                            </div>
                        ))}
                    </motion.div>
                </div>
            </div>

            {/* Scroll Indicator */}
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 1, delay: 1 }}
                className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20"
            >
                <div className="flex flex-col items-center gap-2">
                    <span className="text-xs uppercase tracking-widest text-white/60 font-semibold">Scroll</span>
                    <div className="w-6 h-10 rounded-full border-2 border-white/30 flex items-start justify-center p-2">
                        <motion.div
                            animate={{ y: [0, 12, 0] }}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            className="w-1 h-2 rounded-full bg-white/60"
                        />
                    </div>
                </div>
            </motion.div>
        </section>
    );
}

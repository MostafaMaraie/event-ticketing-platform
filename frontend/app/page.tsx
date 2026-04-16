import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Lightning,
  ShieldCheck,
  Armchair,
  Timer,
  Ticket,
  MusicNotes,
  Trophy,
  MaskHappy,
  Confetti,
  Star,
  Users,
  TrendUp,
} from "@phosphor-icons/react/dist/ssr";
import { EventCard } from "./components/event-card";
import { mockEvents } from "@/lib/mock-data";
import { HeroClient } from "./home-client";

const categories = [
  {
    name: "Concerts",
    icon: MusicNotes,
    description: "Live performances from world-class artists",
    gradient: "from-purple-500/10 via-pink-500/10 to-red-500/10",
  },
  {
    name: "Sports",
    icon: Trophy,
    description: "Championship games and tournaments",
    gradient: "from-blue-500/10 via-cyan-500/10 to-teal-500/10",
  },
  {
    name: "Theater",
    icon: MaskHappy,
    description: "Broadway shows and dramatic performances",
    gradient: "from-amber-500/10 via-orange-500/10 to-red-500/10",
  },
  {
    name: "Festivals",
    icon: Confetti,
    description: "Multi-day cultural celebrations",
    gradient: "from-green-500/10 via-emerald-500/10 to-teal-500/10",
  },
];

export default function HomePage() {
  const featured = mockEvents.slice(0, 6);

  return (
    <>
      {/* ──── Cinematic Hero ──── */}
      <HeroClient />

      {/* ──── Featured Events ──── */}
      <section id="featured" className="py-24 md:py-32 bg-background relative overflow-hidden">
        {/* Decorative background blurs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
          <div className="absolute top-0 left-1/4 w-[500px] h-[500px] bg-accent/5 rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-accent/5 rounded-full blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-6">
          <div className="mb-14">
            <div className="flex items-center gap-2 mb-4">
              <TrendUp size={20} className="text-accent" weight="bold" />
              <span className="text-sm font-bold uppercase tracking-[0.2em] text-accent">
                Trending Now
              </span>
            </div>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-ink mb-4" style={{ fontFamily: "var(--font-display)" }}>
              This Week&apos;s Must-See Events
            </h2>
            <p className="text-lg text-ink-secondary max-w-2xl">
              Hand-picked by our curators. Limited availability—book before they sell out.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featured.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>

          <div className="text-center mt-14">
            <Link
              href="/events"
              className="group inline-flex items-center gap-3 px-10 h-14 rounded-full bg-ink text-white font-bold text-base hover:bg-ink-secondary transition-all duration-300 shadow-elevated hover:shadow-luxury"
            >
              View All Events
              <ArrowRight size={20} weight="bold" className="group-hover:translate-x-1 transition-transform duration-300" />
            </Link>
          </div>
        </div>
      </section>

      {/* ──── Categories ──── */}
      <section className="py-24 md:py-32 bg-canvas relative overflow-hidden">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold text-ink mb-5" style={{ fontFamily: "var(--font-display)" }}>
              Find Your Perfect Experience
            </h2>
            <p className="text-lg text-ink-secondary max-w-2xl mx-auto">
              From intimate jazz clubs to grand arenas—discover events that match your passion
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {categories.map((category) => (
              <Link
                key={category.name}
                href={`/events?category=${category.name.toLowerCase()}`}
                className="group relative overflow-hidden rounded-3xl bg-surface p-8 shadow-card hover:shadow-luxury transition-all duration-500 border border-whisper hover:border-transparent"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${category.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
                <div className="relative">
                  <div className="mb-5 transform group-hover:scale-110 transition-transform duration-500">
                    <category.icon size={48} weight="duotone" className="text-accent" />
                  </div>
                  <h3 className="text-2xl font-bold text-ink mb-2" style={{ fontFamily: "var(--font-display)" }}>
                    {category.name}
                  </h3>
                  <p className="text-sm text-ink-tertiary mb-4 leading-relaxed">
                    {category.description}
                  </p>
                  <ArrowRight size={18} className="text-ink-tertiary group-hover:text-accent group-hover:translate-x-1 transition-all duration-300" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ──── CTA Band ──── */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="absolute inset-0 opacity-5 pointer-events-none">
          <div className="absolute top-0 left-1/4 w-96 h-96 bg-accent rounded-full blur-3xl" />
          <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-accent rounded-full blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-7xl px-6 py-24 md:py-32 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-dark border border-white/10 mb-8">
            <Ticket size={18} weight="duotone" className="text-accent" />
            <span className="text-sm font-bold text-white/90">Get Started Today</span>
          </div>

          <h2 className="text-4xl md:text-5xl lg:text-6xl font-bold mb-6 leading-tight" style={{ fontFamily: "var(--font-display)" }}>
            Ready to Find Your Next
            <span className="block bg-gradient-to-r from-accent via-accent-hover to-accent bg-clip-text text-transparent mt-2">
              Unforgettable Experience?
            </span>
          </h2>

          <p className="text-lg text-white/70 max-w-2xl mx-auto mb-10">
            Create a free account and start booking premium events with confidence.
            Your next great night out is waiting.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/register"
              className="group inline-flex items-center gap-3 px-10 h-14 rounded-full bg-gradient-to-r from-accent to-accent-hover text-white font-bold text-base hover:shadow-luxury transition-all duration-300 overflow-hidden relative"
            >
              <span className="relative z-10">Create Free Account</span>
              <ArrowRight size={20} weight="bold" className="relative z-10 group-hover:translate-x-1 transition-transform duration-300" />
              <div className="absolute inset-0 bg-white/20 transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-300" />
            </Link>
            <Link
              href="/events"
              className="inline-flex items-center gap-3 px-10 h-14 rounded-full glass-dark border border-white/20 text-white font-semibold text-base hover:bg-white/10 transition-all duration-300"
            >
              Browse Events
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}

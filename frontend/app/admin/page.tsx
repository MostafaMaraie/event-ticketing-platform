import {
    CalendarBlank,
    CurrencyDollar,
    Ticket,
    Users,
    TrendUp,
    ArrowUp,
} from "@phosphor-icons/react/dist/ssr";
import { Card } from "../components/ui/card";
import { Badge } from "../components/ui/badge";
import { mockDashboardStats, mockEvents } from "@/lib/mock-data";

const stats = [
    {
        label: "Total Events",
        value: mockDashboardStats.totalEvents,
        icon: CalendarBlank,
        format: (v: number) => v.toString(),
        change: "+2",
        changeLabel: "this month",
    },
    {
        label: "Tickets Sold",
        value: mockDashboardStats.totalTicketsSold,
        icon: Ticket,
        format: (v: number) => v.toLocaleString(),
        change: "+18%",
        changeLabel: "vs last month",
    },
    {
        label: "Total Revenue",
        value: mockDashboardStats.totalRevenue,
        icon: CurrencyDollar,
        format: (v: number) => `$${(v / 1000).toFixed(1)}K`,
        change: "+28%",
        changeLabel: "vs last month",
    },
    {
        label: "Customers",
        value: mockDashboardStats.totalCustomers,
        icon: Users,
        format: (v: number) => v.toLocaleString(),
        change: "+12%",
        changeLabel: "vs last month",
    },
];

export default function AdminDashboardPage() {
    return (
        <div className="space-y-8">
            {/* ──── Stat cards ──── */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {stats.map((s) => (
                    <Card key={s.label} className="p-5">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium uppercase tracking-wider text-ink-tertiary">
                                {s.label}
                            </span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-light">
                                <s.icon size={18} weight="duotone" className="text-accent" />
                            </div>
                        </div>
                        <p className="mt-2 text-2xl font-bold text-ink tracking-tight">
                            {s.format(s.value)}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1 text-xs">
                            <span className="flex items-center gap-0.5 font-semibold text-emerald-600">
                                <ArrowUp size={11} weight="bold" />
                                {s.change}
                            </span>
                            <span className="text-ink-tertiary">{s.changeLabel}</span>
                        </div>
                    </Card>
                ))}
            </div>

            {/* ──── Revenue chart (simplified bar) ──── */}
            <Card className="p-6">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-base font-semibold text-ink">Revenue Trend</h2>
                    <Badge variant="success">
                        <TrendUp size={12} />
                        +28% vs last month
                    </Badge>
                </div>
                <div className="flex items-end gap-3 h-44">
                    {mockDashboardStats.revenueByMonth.map((m) => {
                        const maxRevenue = Math.max(
                            ...mockDashboardStats.revenueByMonth.map((r) => r.revenue),
                        );
                        const height = (m.revenue / maxRevenue) * 100;
                        return (
                            <div key={m.month} className="flex-1 flex flex-col items-center gap-2">
                                <span className="text-[10px] font-semibold text-ink-tertiary tabular-nums">
                                    ${(m.revenue / 1000).toFixed(0)}K
                                </span>
                                <div
                                    className="w-full rounded-t-[var(--radius-sm)] bg-accent/25 hover:bg-accent/40 transition-colors"
                                    style={{ height: `${height}%` }}
                                />
                                <span className="text-[11px] font-medium text-ink-secondary">{m.month}</span>
                            </div>
                        );
                    })}
                </div>
            </Card>

            {/* ──── Top events table ──── */}
            <Card className="overflow-hidden">
                <div className="p-5 border-b border-whisper">
                    <h2 className="text-base font-semibold text-ink">
                        Top Performing Events
                    </h2>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-whisper bg-canvas">
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Event
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Category
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Tickets Sold
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Revenue
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {mockDashboardStats.topEvents.map(
                                ({ event, ticketsSold, revenue }) => (
                                    <tr
                                        key={event.id}
                                        className="border-b border-whisper last:border-0 hover:bg-canvas/50 transition-colors"
                                    >
                                        <td className="px-5 py-3.5">
                                            <p className="font-medium text-ink">{event.title}</p>
                                            <p className="text-xs text-ink-tertiary mt-0.5">
                                                {event.venue?.name}{event.venue?.city ? `, ${event.venue.city}` : ""}
                                            </p>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <Badge variant="default">{event.category}</Badge>
                                        </td>
                                        <td className="px-5 py-3.5 text-right font-medium text-ink">
                                            {ticketsSold.toLocaleString()}
                                        </td>
                                        <td className="px-5 py-3.5 text-right font-medium text-ink">
                                            ${revenue.toLocaleString()}
                                        </td>
                                    </tr>
                                ),
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* ──── Recent events quick table ──── */}
            <Card className="overflow-hidden">
                <div className="p-5 border-b border-whisper flex items-center justify-between">
                    <h2 className="text-base font-semibold text-ink">All Events</h2>
                    <Badge variant="default">{mockEvents.length} total</Badge>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-whisper bg-canvas">
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Title
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Date
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Status
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Price
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Available
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {mockEvents.map((event) => (
                                <tr
                                    key={event.id}
                                    className="border-b border-whisper last:border-0 hover:bg-canvas/50 transition-colors"
                                >
                                    <td className="px-5 py-3.5 font-medium text-ink">
                                        {event.title}
                                    </td>
                                    <td className="px-5 py-3.5 text-ink-secondary">
                                        {new Date(event.date || event.startDate || event.createdAt).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                        })}
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <Badge variant="success">{event.status}</Badge>
                                    </td>
                                    <td className="px-5 py-3.5 text-right text-ink">
                                        ${event.basePrice ?? 0}
                                    </td>
                                    <td className="px-5 py-3.5 text-right text-ink">
                                        {(event.availableSeats ?? 0).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
}
"use client";

import { useState } from "react";
import {
    Plus,
    PencilSimple,
    Eye,
    Trash,
    MagnifyingGlass,
} from "@phosphor-icons/react";
import { Card } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { mockEvents } from "@/lib/mock-data";

const statusVariant: Record<string, "success" | "warning" | "danger" | "default"> = {
    published: "success",
    draft: "warning",
    cancelled: "danger",
    completed: "default",
};

export default function AdminEventsPage() {
    const [search, setSearch] = useState("");
    const events = mockEvents.filter(
        (e) =>
            !search.trim() ||
            e.title.toLowerCase().includes(search.toLowerCase()) ||
            (e.venue?.city?.toLowerCase().includes(search.toLowerCase()) ?? false),
    );

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-ink">Event Management</h2>
                    <p className="text-sm text-ink-secondary">
                        Create, edit, and manage your events.
                    </p>
                </div>
                <Button>
                    <Plus size={16} />
                    Create Event
                </Button>
            </div>

            {/* Search */}
            <div className="relative max-w-sm">
                <MagnifyingGlass
                    size={16}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-tertiary"
                />
                <input
                    type="text"
                    placeholder="Search events..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-9 w-full rounded-xl border border-whisper bg-surface pl-9 pr-3 text-sm placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-accent/30 focus:border-accent"
                />
            </div>

            {/* Table */}
            <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-whisper bg-canvas">
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Event
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Date
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Venue
                                </th>
                                <th className="text-left px-5 py-3 font-medium text-ink-secondary">
                                    Status
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Price
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Seats
                                </th>
                                <th className="text-right px-5 py-3 font-medium text-ink-secondary">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {events.map((event) => (
                                <tr
                                    key={event.id}
                                    className="border-b border-whisper last:border-0 hover:bg-canvas/50 transition-colors"
                                >
                                    <td className="px-5 py-3.5">
                                        <p className="font-medium text-ink">{event.title}</p>
                                        <p className="text-xs text-ink-tertiary">{event.category}</p>
                                    </td>
                                    <td className="px-5 py-3.5 text-ink-secondary whitespace-nowrap">
                                        {new Date(event.date || event.startDate || event.createdAt).toLocaleDateString("en-US", {
                                            month: "short",
                                            day: "numeric",
                                            year: "numeric",
                                        })}
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <p className="text-ink-secondary">{event.venue?.name}</p>
                                        <p className="text-xs text-ink-tertiary">{event.venue?.city}</p>
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <Badge variant={statusVariant[event.status]}>
                                            {event.status}
                                        </Badge>
                                    </td>
                                    <td className="px-5 py-3.5 text-right text-ink">
                                        ${event.basePrice ?? 0}
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <span className="text-ink">
                                            {(event.availableSeats ?? 0).toLocaleString()}
                                        </span>
                                        <span className="text-ink-tertiary">
                                            /{(event.totalSeats ?? 0).toLocaleString()}
                                        </span>
                                    </td>
                                    <td className="px-5 py-3.5 text-right">
                                        <div className="flex items-center justify-end gap-1">
                                            <button
                                                className="p-1.5 rounded-xl text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
                                                title="View"
                                            >
                                                <Eye size={16} />
                                            </button>
                                            <button
                                                className="p-1.5 rounded-xl text-ink-secondary hover:text-ink hover:bg-canvas transition-colors"
                                                title="Edit"
                                            >
                                                <PencilSimple size={16} />
                                            </button>
                                            <button
                                                className="p-1.5 rounded-xl text-ink-secondary hover:text-danger hover:bg-danger/5 transition-colors"
                                                title="Delete"
                                            >
                                                <Trash size={16} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {events.length === 0 && (
                    <div className="py-12 text-center text-sm text-ink-secondary">
                        No events found matching your search.
                    </div>
                )}
            </Card>
        </div>
    );
}
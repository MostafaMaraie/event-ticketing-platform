"use client";

import { useState } from "react";
import {
    Plus,
    PencilSimple,
    Trash,
    Buildings,
    MapPin,
} from "@phosphor-icons/react";
import { Card } from "../../components/ui/card";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { mockVenues } from "@/lib/mock-data";

export default function AdminVenuesPage() {
    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                    <h2 className="text-lg font-semibold text-ink">Venue Management</h2>
                    <p className="text-sm text-ink-secondary">
                        Manage venues and their seating configurations.
                    </p>
                </div>
                <Button>
                    <Plus size={16} />
                    Add Venue
                </Button>
            </div>

            {/* Venue cards */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {mockVenues.map((venue) => (
                    <Card key={venue.id} hover className="p-6">
                        <div className="flex items-start justify-between mb-4">
                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-light">
                                <Buildings size={20} weight="duotone" className="text-accent" />
                            </div>
                            <div className="flex gap-1">
                                <button className="p-1.5 rounded-xl text-ink-secondary hover:text-ink hover:bg-canvas transition-colors">
                                    <PencilSimple size={15} />
                                </button>
                                <button className="p-1.5 rounded-xl text-ink-secondary hover:text-danger hover:bg-danger/5 transition-colors">
                                    <Trash size={15} />
                                </button>
                            </div>
                        </div>

                        <h3 className="text-base font-semibold text-ink">{venue.name}</h3>

                        <div className="mt-2 flex items-center gap-1.5 text-sm text-ink-secondary">
                            <MapPin size={14} />
                            {venue.city}, {venue.state}, {venue.country}
                        </div>

                        <p className="mt-1 text-xs text-ink-tertiary">{venue.address}</p>

                        <div className="mt-4 pt-4 border-t border-whisper">
                            <div className="flex items-center justify-between text-sm mb-3">
                                <span className="text-ink-secondary">Total Capacity</span>
                                <span className="font-semibold text-ink">
                                    {(venue.capacity ?? venue.totalCapacity ?? 0).toLocaleString()}
                                </span>
                            </div>

                            <p className="text-xs font-medium text-ink-tertiary uppercase tracking-wider mb-2">
                                Sections
                            </p>
                            <div className="space-y-1.5">
                                {(venue.sections ?? []).map((section) => (
                                    <div
                                        key={section.id}
                                        className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2 text-xs"
                                    >
                                        <span className="font-medium text-ink">{section.name}</span>
                                        <div className="flex items-center gap-3 text-ink-secondary">
                                            <span>
                                                {section.rows}×{section.seatsPerRow} seats
                                            </span>
                                            <Badge variant="default">{section.priceMultiplier}×</Badge>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
}
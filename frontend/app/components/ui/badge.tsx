import type { ReactNode } from "react";

type BadgeVariant = "default" | "success" | "danger" | "warning" | "accent";

const variants: Record<BadgeVariant, string> = {
    default: "bg-canvas text-ink-tertiary border-whisper",
    success: "bg-success-light text-success border-success/20",
    danger: "bg-danger-light text-danger border-danger/20",
    warning: "bg-warning-light text-warning border-warning/20",
    accent: "bg-accent-light text-accent-dark border-accent/20",
};

export function Badge({
    children,
    variant = "default",
    className = "",
}: {
    children: ReactNode;
    variant?: BadgeVariant;
    className?: string;
}) {
    return (
        <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}
        >
            {children}
        </span>
    );
}

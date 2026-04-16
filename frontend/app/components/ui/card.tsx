import type { ReactNode } from "react";

export function Card({
    children,
    className = "",
    hover = false,
}: {
    children: ReactNode;
    className?: string;
    hover?: boolean;
}) {
    return (
        <div
            className={`rounded-2xl border border-whisper bg-surface shadow-card ${hover
                ? "transition-all duration-300 hover:shadow-premium hover:border-transparent"
                : ""
                } ${className}`}
        >
            {children}
        </div>
    );
}

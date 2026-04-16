"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { motion } from "framer-motion";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: Variant;
    size?: Size;
    loading?: boolean;
}

const base =
    "inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none";

const variants: Record<Variant, string> = {
    primary: "bg-accent text-white hover:bg-accent-hover shadow-sm hover:shadow-elevated",
    secondary:
        "border border-whisper bg-surface text-ink hover:bg-canvas hover:border-accent/30",
    ghost: "text-ink-tertiary hover:text-ink hover:bg-canvas",
    danger: "bg-danger text-white hover:bg-danger/90 shadow-sm",
};

const sizes: Record<Size, string> = {
    sm: "h-9 px-4 text-[13px]",
    md: "h-11 px-6 text-sm",
    lg: "h-13 px-8 text-base",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
    ({ variant = "primary", size = "md", loading, children, className = "", ...props }, ref) => {
        return (
            <motion.button
                ref={ref}
                whileTap={{ scale: 0.97 }}
                transition={{ type: "spring", stiffness: 400, damping: 17 }}
                className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
                disabled={loading || props.disabled}
                {...(props as Record<string, unknown>)}
            >
                {loading && (
                    <span className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                )}
                {children}
            </motion.button>
        );
    },
);

Button.displayName = "Button";

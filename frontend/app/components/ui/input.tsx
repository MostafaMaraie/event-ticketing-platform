import { forwardRef, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    label?: string;
    error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
    ({ label, error, className = "", id, ...props }, ref) => {
        const inputId = id || label?.toLowerCase().replace(/\s+/g, "-");

        return (
            <div className="flex flex-col gap-1.5">
                {label && (
                    <label htmlFor={inputId} className="text-sm font-medium text-ink">
                        {label}
                    </label>
                )}
                <input
                    ref={ref}
                    id={inputId}
                    className={`h-12 rounded-xl border-2 bg-input-background px-4 text-sm text-ink placeholder:text-ink-tertiary transition-all focus:outline-none focus:ring-4 focus:ring-accent/10 focus:border-accent ${error ? "border-danger" : "border-whisper"
                        } ${className}`}
                    {...props}
                />
                {error && <p className="text-xs text-danger">{error}</p>}
            </div>
        );
    },
);

Input.displayName = "Input";

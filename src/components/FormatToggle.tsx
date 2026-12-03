"use client";

import type { CopyFormat } from "@/lib/export-formatters";
import { cn } from "@/lib/utils";

interface FormatToggleProps {
  value: CopyFormat;
  onChange: (format: CopyFormat) => void;
  label?: string;
}

/** Accessible segmented toggle between Markdown and Plain text copy formats. */
export function FormatToggle({
  value,
  onChange,
  label = "Copy format",
}: FormatToggleProps) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex rounded-lg border border-outline-variant bg-surface-container-low p-0.5"
    >
      {(
        [
          { key: "markdown", text: "Markdown" },
          { key: "text", text: "Plain text" },
        ] as const
      ).map((option) => {
        const active = value === option.key;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.key)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
              active
                ? "bg-surface-container-lowest text-on-surface shadow-xs font-semibold"
                : "text-on-surface-variant hover:text-on-surface",
            )}
          >
            {option.text}
          </button>
        );
      })}
    </div>
  );
}

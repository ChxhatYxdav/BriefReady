import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
  {
    variants: {
      variant: {
        confirmed: "bg-primary-fixed text-on-primary-fixed",
        unclear: "bg-secondary-container text-on-secondary-fixed",
        missing: "bg-error-container text-on-error-container",
        conflict: "bg-tertiary-fixed text-on-tertiary-fixed-variant",
        neutral:
          "bg-surface-container text-on-surface-variant border border-outline-variant/60",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

/** Status or provenance pill badge. */
export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

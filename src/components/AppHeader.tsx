"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Request" },
  { href: "/review", label: "Review" },
  { href: "/brief", label: "Brief" },
  { href: "/questions", label: "Questions" },
] as const;

/** Sticky editorial top navigation shared across all four BriefReady routes. */
export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, state, draftInputText, clearAll } = useBriefReady();

  const hasContent =
    hydrated && (state.mode !== "idle" || draftInputText.trim().length > 0);

  const handleClearAll = () => {
    clearAll();
    if (pathname !== "/") {
      router.push("/");
    }
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-outline-variant/60 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-8 sm:py-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:gap-x-10">
          <Link
            href="/"
            className="font-headline text-2xl font-bold tracking-tight text-on-surface rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            BriefReady
          </Link>
          <nav
            aria-label="Primary Navigation"
            className="flex flex-wrap items-center gap-4 sm:gap-8 text-sm"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "pb-1 transition-colors duration-200 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    isActive
                      ? "border-b-2 border-primary font-semibold text-primary"
                      : "text-on-surface-variant hover:text-primary",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {hydrated && state.mode !== "idle" && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-outline-variant/60 bg-surface-container px-3 py-1 text-xs font-medium text-on-surface-variant">
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  state.mode === "manual" ? "bg-tertiary" : "bg-primary",
                )}
              />
              {state.mode === "manual" ? "Manual mode" : "Verified draft"}
            </span>
          )}

          {hasContent && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearAll}
              className="text-on-surface-variant hover:text-tertiary"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear all</span>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}

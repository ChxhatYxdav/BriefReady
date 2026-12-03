"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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

  return (
    <header className="sticky top-0 z-30 w-full border-b border-outline-variant/60 bg-surface">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-6 py-4 sm:px-8">
        <div className="flex items-center gap-8 sm:gap-10">
          <Link
            href="/"
            className="font-headline text-2xl font-bold tracking-tight text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            BriefReady
          </Link>
          <nav aria-label="Primary Navigation" className="flex items-center gap-5 sm:gap-8 text-sm">
            {NAV_ITEMS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "pb-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm",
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
      </div>
    </header>
  );
}

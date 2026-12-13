"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RotateCcw, Zap } from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "Request", step: 1 },
  { href: "/review", label: "Review", step: 2 },
  { href: "/brief", label: "Brief", step: 3 },
  { href: "/questions", label: "Questions", step: 4 },
] as const;

/**
 * Left sidebar navigation rail (top responsive bar on mobile) with 4-stage
 * step links, live Project Pulse summary, and Clear all action.
 */
export function AppHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { hydrated, state, draftInputText, clearAll } = useBriefReady();
  const [confirmClearOpen, setConfirmClearOpen] = React.useState(false);

  const hasContent =
    hydrated && (state.mode !== "idle" || draftInputText.trim().length > 0);

  const confirmedCount = hydrated
    ? state.points.filter((p) => p.status === "Confirmed").length
    : 0;
  const partialCount = hydrated
    ? state.points.filter((p) => p.status === "Partially Specified").length
    : 0;
  const missingCount = hydrated
    ? state.points.filter((p) => p.status === "Missing").length
    : 0;
  const checkedDeliverables = hydrated
    ? state.checklist.filter((item) => item.checked).length
    : 0;
  const totalDeliverables = hydrated ? state.checklist.length : 0;

  const handleRequestClearAll = () => {
    setConfirmClearOpen(true);
  };

  const handleConfirmClearAll = () => {
    setConfirmClearOpen(false);
    clearAll();
    if (pathname !== "/") {
      router.push("/");
    }
  };

  return (
    <aside
      aria-label="Workspace Sidebar"
      className="w-full lg:w-72 xl:w-80 shrink-0 bg-slate-900 text-white flex flex-col justify-between p-4 sm:p-6 lg:min-h-screen lg:sticky lg:top-0 lg:h-screen z-30 shadow-xl"
    >
      <div>
        <div className="mb-4 sm:mb-6 lg:mb-8 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 sm:gap-3 group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl border border-white/25 bg-white/15 shadow-sm backdrop-blur-sm transition-colors group-hover:bg-white/25">
              <Zap
                className="h-5 w-5 text-tertiary-fixed"
                aria-hidden="true"
              />
            </div>
            <div>
              <span className="block font-headline text-xl sm:text-2xl font-bold leading-none tracking-tight text-white">
                BriefReady
              </span>
              <span className="mt-1 block text-[10px] sm:text-[11px] font-medium uppercase tracking-wide text-on-primary-container">
                Scope Clarity Studio
              </span>
            </div>
          </Link>

          {hasContent && (
            <button
              type="button"
              onClick={handleRequestClearAll}
              className="lg:hidden inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear all</span>
            </button>
          )}
        </div>

        <nav
          aria-label="Primary Navigation"
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-2"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href === "/brief" && pathname.startsWith("/brief/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 sm:gap-3 w-full min-h-[42px] px-3 py-2 lg:px-4 lg:py-3 rounded-xl text-left text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
                  isActive
                    ? "bg-white text-primary shadow-md font-semibold"
                    : "text-on-primary-container hover:bg-white/10 hover:text-white font-medium",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold",
                    isActive
                      ? "bg-primary-fixed text-primary"
                      : "bg-white/15 text-white",
                  )}
                >
                  {item.step}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {hydrated && state.mode !== "idle" && (
          <div className="lg:hidden mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700/60 bg-slate-800/75 px-3 py-2 text-[11px]">
            <span className="font-semibold text-tertiary-fixed tabular-nums">
              {confirmedCount} Confirmed
            </span>
            <span className="font-semibold text-amber-300 tabular-nums">
              {partialCount} Partial
            </span>
            <span className="font-semibold text-secondary-fixed-dim tabular-nums">
              {missingCount} Missing
            </span>
          </div>
        )}
      </div>

      <div className="hidden lg:block mt-8 space-y-3">
        <div className="rounded-xl border border-slate-700/60 bg-slate-800/80 p-4 text-white backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-primary-container">
              Project Pulse
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                !hydrated || state.mode === "idle"
                  ? "bg-white/15 text-on-primary-container"
                  : state.mode === "manual"
                    ? "bg-amber-300/20 text-amber-200"
                    : "bg-tertiary-fixed text-on-tertiary-fixed",
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  !hydrated || state.mode === "idle"
                    ? "bg-on-primary-container"
                    : state.mode === "manual"
                      ? "bg-amber-300"
                      : "bg-tertiary",
                )}
              />
              {!hydrated || state.mode === "idle"
                ? "Idle"
                : state.mode === "manual"
                  ? "Manual"
                  : "Active"}
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-on-primary-container">Confirmed</span>
              <span className="font-bold tabular-nums text-tertiary-fixed">
                {confirmedCount} {confirmedCount === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-primary-container">
                Partially Specified
              </span>
              <span className="font-bold tabular-nums text-amber-300">
                {partialCount} {partialCount === 1 ? "item" : "items"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-primary-container">Missing</span>
              <span className="font-bold tabular-nums text-secondary-fixed-dim">
                {missingCount} {missingCount === 1 ? "item" : "items"}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
            <span className="text-on-primary-container">Deliverables</span>
            <span className="font-semibold tabular-nums text-white">
              {checkedDeliverables} of {totalDeliverables} done
            </span>
          </div>
        </div>

        {hasContent && (
          <button
            type="button"
            onClick={handleRequestClearAll}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/60 px-4 py-2.5 text-xs font-semibold text-on-primary-container transition-colors hover:border-secondary-fixed-dim/50 hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear all</span>
          </button>
        )}
      </div>

      <Dialog open={confirmClearOpen} onOpenChange={setConfirmClearOpen}>
        <DialogContent>
          <DialogTitle>Clear all workspace data?</DialogTitle>
          <DialogDescription>
            This removes your pasted client message, extracted review items,
            brief edits, recorded client answers, and change history from this
            browser. This cannot be undone.
          </DialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmClearOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmClearAll}
            >
              Confirm clear all
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </aside>
  );
}

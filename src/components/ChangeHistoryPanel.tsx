import { ArrowRight, History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import type { ChangeHistoryEntry, ChangeHistoryType } from "@/lib/schemas";
import { cn } from "@/lib/utils";

const TYPE_META: Record<
  ChangeHistoryType,
  { label: string; variant: "neutral" | "unclear" | "confirmed" | "conflict" }
> = {
  edit: { label: "Edit", variant: "neutral" },
  label_change: { label: "Label change", variant: "unclear" },
  client_answer: { label: "Client answer", variant: "confirmed" },
  conflict_choice: { label: "Conflict choice", variant: "conflict" },
};

/**
 * Displays chronological audit history of all edits, label/status changes,
 * recorded client answers, and conflict resolutions with timestamps and before/after values.
 */
export function ChangeHistoryPanel({
  entries,
  className,
}: {
  entries: ChangeHistoryEntry[];
  className?: string;
}) {
  const newestFirst = [...entries].reverse();

  return (
    <section
      aria-labelledby="change-history-heading"
      className={cn("mt-8", className)}
    >
      <Card className="p-6 md:p-7">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2
              id="change-history-heading"
              className="font-headline text-xl font-bold text-on-surface"
            >
              Change History
            </h2>
          </div>
          <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-xs font-bold tabular-nums text-primary">
            {entries.length} {entries.length === 1 ? "change" : "changes"}
          </span>
        </div>

        <p className="mb-4 text-xs text-on-surface-variant">
          Tracks every edit, label or status change, recorded client answer, and
          conflict choice with timestamp, before, and after values. Saved locally
          across refreshes until cleared with Clear all.
        </p>

        {newestFirst.length === 0 ? (
          <p className="rounded-lg border border-outline-variant/50 bg-surface-container-low p-4 text-xs text-on-surface-variant">
            No edits, label changes, recorded client answers, or conflict choices
            recorded yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {newestFirst.map((entry) => {
              const meta = TYPE_META[entry.type];
              return (
                <li
                  key={entry.id}
                  className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-4 text-xs"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                      <span className="font-semibold text-on-surface">
                        {entry.target}
                      </span>
                    </div>
                    <time
                      dateTime={entry.timestamp}
                      className="text-on-surface-variant tabular-nums"
                    >
                      {new Date(entry.timestamp).toLocaleString()}
                    </time>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                    <div className="rounded-md border border-outline-variant/50 bg-white/80 px-3 py-2 text-on-surface-variant">
                      <span className="mr-1 font-semibold uppercase tracking-wide text-[10px] text-outline">
                        Before:
                      </span>
                      <span className="break-words">{entry.before}</span>
                    </div>
                    <ArrowRight
                      className="hidden h-3.5 w-3.5 text-outline sm:block"
                      aria-hidden="true"
                    />
                    <div className="rounded-md border border-primary/20 bg-white px-3 py-2 text-on-surface">
                      <span className="mr-1 font-semibold uppercase tracking-wide text-[10px] text-primary">
                        After:
                      </span>
                      <span className="break-words font-medium">
                        {entry.after}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </section>
  );
}

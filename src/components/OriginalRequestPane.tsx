"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import type { ConflictItem, PointStatus, VerifiedPoint } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface ActiveTraceSpan {
  start: number;
  end: number;
  kind: "confirmed" | "partial" | "conflict";
}

interface HighlightSpan {
  start: number;
  end: number;
  kind: "confirmed" | "partial" | "conflict";
  isActive: boolean;
}

interface TextSegment {
  text: string;
  kind: "plain" | "confirmed" | "partial" | "conflict";
  isActive: boolean;
}

function buildTextSegments(
  originalText: string,
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  activePointId?: string | null,
  activeSpan?: ActiveTraceSpan | null,
): TextSegment[] {
  if (!originalText) {
    return [];
  }

  const candidates: HighlightSpan[] = [];

  if (
    activeSpan &&
    activeSpan.start < activeSpan.end &&
    activeSpan.end <= originalText.length
  ) {
    candidates.push({
      start: activeSpan.start,
      end: activeSpan.end,
      kind: activeSpan.kind,
      isActive: true,
    });
  }

  for (const point of points) {
    if (
      point.startIndex === null ||
      point.endIndex === null ||
      point.startIndex >= point.endIndex ||
      point.endIndex > originalText.length
    ) {
      continue;
    }
    const kind: HighlightSpan["kind"] =
      point.status === "Confirmed" ? "confirmed" : "partial";
    candidates.push({
      start: point.startIndex,
      end: point.endIndex,
      kind,
      isActive: !activeSpan && activePointId === point.id,
    });
  }

  for (const conflict of conflicts) {
    if (conflict.resolution !== "unresolved") {
      continue;
    }
    for (const opt of [conflict.optionA, conflict.optionB]) {
      if (opt.startIndex < opt.endIndex && opt.endIndex <= originalText.length) {
        candidates.push({
          start: opt.startIndex,
          end: opt.endIndex,
          kind: "conflict",
          isActive: false,
        });
      }
    }
  }

  candidates.sort((a, b) => {
    if (a.isActive !== b.isActive) {
      return a.isActive ? -1 : 1;
    }
    if (a.kind !== b.kind) {
      const rank = { conflict: 0, partial: 1, confirmed: 2 };
      return rank[a.kind] - rank[b.kind];
    }
    return a.start - b.start;
  });

  const accepted: HighlightSpan[] = [];
  for (const candidate of candidates) {
    const overlaps = accepted.some(
      (existing) =>
        candidate.start < existing.end && existing.start < candidate.end,
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }

  accepted.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const span of accepted) {
    if (span.start > cursor) {
      segments.push({
        text: originalText.slice(cursor, span.start),
        kind: "plain",
        isActive: false,
      });
    }
    segments.push({
      text: originalText.slice(span.start, span.end),
      kind: span.kind,
      isActive: span.isActive,
    });
    cursor = span.end;
  }

  if (cursor < originalText.length) {
    segments.push({
      text: originalText.slice(cursor),
      kind: "plain",
      isActive: false,
    });
  }

  return segments;
}

const MARK_STYLES: Record<Exclude<TextSegment["kind"], "plain">, string> = {
  confirmed: "bg-emerald-100 text-emerald-900",
  partial: "bg-amber-100 text-amber-900",
  conflict: "bg-rose-100 text-rose-900",
};

interface OriginalRequestPaneProps {
  originalText: string;
  points: VerifiedPoint[];
  conflicts?: ConflictItem[];
  activePointId?: string | null;
  activeSpan?: ActiveTraceSpan | null;
}

/**
 * Displays the immutable original client request safely (React text nodes only,
 * never raw HTML) with inline color-coded highlights mapped from verified offsets.
 */
export function OriginalRequestPane({
  originalText,
  points,
  conflicts = [],
  activePointId = null,
  activeSpan = null,
}: OriginalRequestPaneProps) {
  const segments = React.useMemo(
    () =>
      buildTextSegments(
        originalText,
        points,
        conflicts,
        activePointId,
        activeSpan,
      ),
    [originalText, points, conflicts, activePointId, activeSpan],
  );

  const activeMarkRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    if ((activePointId || activeSpan) && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activePointId, activeSpan]);

  return (
    <Card className="p-6 md:p-7">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-outline-variant/50 pb-3">
        <h2 className="font-headline text-xl font-bold text-on-surface">
          Original Request
        </h2>
        <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-xs font-semibold text-primary">
          Client Message
        </span>
      </div>

      <p className="mb-6 whitespace-pre-wrap break-words text-base leading-relaxed text-on-surface">
        {segments.map((segment, index) => {
          if (segment.kind === "plain") {
            return <React.Fragment key={index}>{segment.text}</React.Fragment>;
          }

          return (
            <mark
              key={index}
              ref={segment.isActive ? activeMarkRef : undefined}
              data-active-trace={segment.isActive ? "true" : undefined}
              className={cn(
                "rounded-md px-1.5 py-0.5 font-medium transition-shadow duration-150",
                MARK_STYLES[segment.kind],
                segment.isActive && "ring-2 ring-primary ring-offset-1",
              )}
            >
              {segment.text}
            </mark>
          );
        })}
      </p>

      <div className="flex flex-wrap gap-4 border-t border-outline-variant/50 pt-4 text-xs font-semibold text-on-surface-variant">
        <div className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          <span>Confirmed</span>
        </div>
        <div className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          <span>Partially Specified</span>
        </div>
        <div className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          <span>Possible conflict</span>
        </div>
      </div>
    </Card>
  );
}

export type FilterStatus = "all" | PointStatus;

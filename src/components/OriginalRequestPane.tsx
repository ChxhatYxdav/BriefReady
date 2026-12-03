"use client";

import * as React from "react";
import { Card } from "@/components/ui/card";
import type { ConflictItem, PointStatus, VerifiedPoint } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export interface ActiveTraceSpan {
  start: number;
  end: number;
  kind: "confirmed" | "unclear" | "conflict";
}

interface HighlightSpan {
  start: number;
  end: number;
  kind: "confirmed" | "unclear" | "conflict";
  isActive: boolean;
}

interface TextSegment {
  text: string;
  kind: "plain" | "confirmed" | "unclear" | "conflict";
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
      point.status === "Confirmed" ? "confirmed" : "unclear";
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

  // Prioritize active traced span first, then conflict/unclear/confirmed, then startIndex.
  candidates.sort((a, b) => {
    if (a.isActive !== b.isActive) {
      return a.isActive ? -1 : 1;
    }
    if (a.kind !== b.kind) {
      const rank = { conflict: 0, unclear: 1, confirmed: 2 };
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
  confirmed: "bg-primary-fixed text-on-primary-fixed",
  unclear: "bg-secondary-container text-on-secondary-fixed",
  conflict: "bg-tertiary-fixed text-on-tertiary-fixed-variant",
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
 * never raw HTML) with inline highlights mapped from verified character offsets.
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
    <Card className="p-6 sm:p-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <h2 className="font-headline text-2xl font-semibold text-on-surface">
          Original Request
        </h2>
        <span className="rounded-md border border-outline-variant/40 bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface-variant">
          Pasted message
        </span>
      </div>

      <blockquote className="whitespace-pre-wrap break-words border-l-2 border-outline-variant pl-5 font-headline text-lg italic leading-relaxed text-on-surface">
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
                "rounded px-1.5 py-0.5 font-body text-sm font-medium not-italic transition-shadow",
                MARK_STYLES[segment.kind],
                segment.isActive && "ring-2 ring-primary ring-offset-2",
              )}
            >
              {segment.text}
            </mark>
          );
        })}
      </blockquote>

      <div className="mt-8 border-t border-outline-variant/60 pt-6">
        <p className="mb-3 text-xs font-semibold text-on-surface-variant">
          Highlight Legend
        </p>
        <div className="flex flex-wrap gap-x-5 gap-y-2.5 text-xs text-on-surface-variant">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-sm border border-primary/30 bg-primary-fixed" />
            <span>Confirmed scope</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-sm border border-outline/30 bg-secondary-container" />
            <span>Vague / Needs clarity</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-sm border border-tertiary/30 bg-tertiary-fixed" />
            <span>Possible conflict</span>
          </div>
        </div>
      </div>
    </Card>
  );
}

export type FilterStatus = "all" | PointStatus;

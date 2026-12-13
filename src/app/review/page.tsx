"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Crosshair,
  GitCompareArrows,
  Info,
  Pencil,
  Plus,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { ChangeHistoryPanel } from "@/components/ChangeHistoryPanel";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import {
  OriginalRequestPane,
  type ActiveTraceSpan,
  type FilterStatus,
} from "@/components/OriginalRequestPane";
import {
  ConflictBadge,
  PointStatusBadge,
  ProvenanceBadge,
} from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  BRIEF_CATEGORIES,
  CATEGORY_KEYS,
  type BriefCategory,
  type PointStatus,
  type ScopeCreepStatus,
  type VerifiedPoint,
} from "@/lib/schemas";
import {
  resolveConflictInState,
  updateScopeCreepStatusInState,
} from "@/lib/state-mutations";
import { cn } from "@/lib/utils";

interface EditingPointDraft {
  pointId: string;
  status: PointStatus;
  label: string;
  value: string;
}

export default function ReviewPage() {
  const {
    hydrated,
    state,
    analysisNotice,
    setState,
    updatePoint,
    addManualPoint,
  } = useBriefReady();

  const [filter, setFilter] = React.useState<FilterStatus>("all");
  const [activePointId, setActivePointId] = React.useState<string | null>(null);
  const [activeSpan, setActiveSpan] = React.useState<ActiveTraceSpan | null>(
    null,
  );
  const [editingDraft, setEditingDraft] =
    React.useState<EditingPointDraft | null>(null);
  const [showAddForm, setShowAddForm] = React.useState(false);
  const [newPointCategory, setNewPointCategory] =
    React.useState<BriefCategory>("project_scope");
  const [newPointStatus, setNewPointStatus] = React.useState<
    "Confirmed" | "Partially Specified"
  >("Confirmed");
  const [newPointLabel, setNewPointLabel] = React.useState("");
  const [newPointValue, setNewPointValue] = React.useState("");

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 md:px-10 md:py-10">
        <p className="text-sm text-on-surface-variant">Loading saved review…</p>
      </main>
    );
  }

  if (state.mode === "idle") {
    return (
      <EmptyAnalysisState
        heading="No request reviewed yet"
        description="Paste a client request on the Request screen and click Analyse to inspect confirmed, partially specified, and missing points alongside the original wording."
      />
    );
  }

  const confirmedCount = state.points.filter(
    (p) => p.status === "Confirmed",
  ).length;
  const partialCount = state.points.filter(
    (p) => p.status === "Partially Specified",
  ).length;
  const missingCount = state.points.filter(
    (p) => p.status === "Missing",
  ).length;

  const coveredCategoryCount = CATEGORY_KEYS.filter((cat) =>
    state.points.some((p) => p.category === cat && p.status === "Confirmed"),
  ).length;
  const readinessPercent = Math.round(
    (coveredCategoryCount / CATEGORY_KEYS.length) * 100,
  );

  const filteredPoints =
    filter === "all"
      ? state.points
      : state.points.filter((p) => p.status === filter);

  const groupedCategories = CATEGORY_KEYS.map((categoryKey) => ({
    category: BRIEF_CATEGORIES[categoryKey],
    points: filteredPoints.filter((p) => p.category === categoryKey),
  })).filter((group) => group.points.length > 0);

  const handleTracePoint = (pointId: string) => {
    setActiveSpan(null);
    setActivePointId((prev) => (prev === pointId ? null : pointId));
  };

  const handleTraceSpan = (span: ActiveTraceSpan) => {
    setActivePointId(null);
    setActiveSpan((prev) =>
      prev && prev.start === span.start && prev.end === span.end ? null : span,
    );
  };

  const startEditing = (point: VerifiedPoint) => {
    setEditingDraft({
      pointId: point.id,
      status: point.status,
      label: point.label,
      value: point.value ?? "",
    });
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDraft) {
      return;
    }
    updatePoint({
      pointId: editingDraft.pointId,
      status: editingDraft.status,
      label: editingDraft.label,
      value: editingDraft.status === "Missing" ? null : editingDraft.value,
    });
    if (activePointId === editingDraft.pointId) {
      setActivePointId(null);
    }
    setEditingDraft(null);
  };

  const handleAddManualPoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPointLabel.trim() || !newPointValue.trim()) {
      return;
    }
    addManualPoint({
      category: newPointCategory,
      status: newPointStatus,
      label: newPointLabel,
      value: newPointValue,
    });
    setNewPointLabel("");
    setNewPointValue("");
    setShowAddForm(false);
  };

  const filterButtons: Array<{
    key: FilterStatus;
    label: string;
    count: number;
    hoverStyle: string;
  }> = [
    {
      key: "all",
      label: "All",
      count: state.points.length,
      hoverStyle: "hover:border-primary hover:text-primary",
    },
    {
      key: "Confirmed",
      label: "Confirmed",
      count: confirmedCount,
      hoverStyle: "hover:border-emerald-500 hover:text-emerald-700",
    },
    {
      key: "Partially Specified",
      label: "Partially Specified",
      count: partialCount,
      hoverStyle: "hover:border-amber-500 hover:text-amber-700",
    },
    {
      key: "Missing",
      label: "Missing",
      count: missingCount,
      hoverStyle: "hover:border-rose-500 hover:text-rose-700",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            Step 2 · Analysis
          </span>
          <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface leading-[1.15] md:text-4xl mb-2">
            Review &amp; Extract Findings
          </h1>
          <p className="text-sm text-on-surface-variant md:text-base">
            Every extracted requirement retains its verified source excerpt.
            Select Trace on any card to highlight it in the original message.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button variant="secondary" asChild>
            <Link href="/brief">View Brief</Link>
          </Button>
          <Button asChild>
            <Link href="/questions">
              <span>Generate Client Questions</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Category clarity progress bar */}
      <div className="mb-6 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-4 sm:p-5 vibrant-card-shadow">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-on-surface">
            Brief Clarity: {coveredCategoryCount} of {CATEGORY_KEYS.length}{" "}
            categories confirmed ({readinessPercent}%)
          </span>
          <span className="text-on-surface-variant">
            {confirmedCount} Confirmed · {partialCount} Partially Specified ·{" "}
            {missingCount} Missing
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={readinessPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Confirmed category readiness"
          className="h-2 w-full overflow-hidden rounded-full bg-surface-container"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-primary-container transition-all duration-300"
            style={{ width: `${readinessPercent}%` }}
          />
        </div>
      </div>

      {state.mode === "manual" && (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900"
        >
          <Wrench className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Manual Mode Active</p>
            <p className="mt-1 text-xs leading-relaxed">
              {analysisNotice ??
                state.manualModeReason ??
                "Model extraction was unavailable. Your original text, extracted cues, vague-word flags, and 14-category checklist are preserved below."}
            </p>
          </div>
        </div>
      )}

      {state.discardedQuotesCount > 0 && (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-xl border border-outline-variant/70 bg-surface-container-low px-5 py-3.5 text-sm text-on-surface"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p className="text-xs leading-relaxed text-on-surface-variant">
            <strong className="font-semibold text-on-surface">
              {state.discardedQuotesCount}{" "}
              {state.discardedQuotesCount === 1 ? "point was" : "points were"}{" "}
              discarded
            </strong>{" "}
            because the quoted phrase could not be verified verbatim in the
            original request.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-5 lg:sticky lg:top-6">
          <OriginalRequestPane
            originalText={state.originalText}
            points={state.points}
            conflicts={state.conflicts}
            activePointId={activePointId}
            activeSpan={activeSpan}
          />
        </aside>

        <section className="lg:col-span-7">
          {state.conflicts.length > 0 && (
            <section
              aria-labelledby="conflicts-heading"
              className="mb-8 space-y-3"
            >
              <h2
                id="conflicts-heading"
                className="font-headline text-2xl font-bold text-on-surface"
              >
                Contradictions to Resolve ({state.conflicts.length})
              </h2>

              {state.conflicts.map((conflict) => (
                <article
                  key={conflict.id}
                  className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 vibrant-card-shadow"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <ConflictBadge />
                      <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        {BRIEF_CATEGORIES[conflict.category].label}
                      </span>
                    </div>

                    {conflict.resolution === "chose_a" ||
                    conflict.resolution === "chose_b" ? (
                      <ProvenanceBadge origin="chosen_by_you" />
                    ) : conflict.resolution === "client_clarification" ? (
                      <ProvenanceBadge origin="client_clarification" />
                    ) : null}
                  </div>

                  <p className="mb-4 text-sm font-medium text-on-surface">
                    {conflict.description}
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div
                      className={cn(
                        "rounded-lg border p-3.5 text-sm",
                        conflict.resolution === "chose_a"
                          ? "border-primary bg-primary-fixed/40"
                          : "border-outline-variant/70 bg-surface-container-lowest",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-on-surface-variant">
                          Statement A
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleTraceSpan({
                              start: conflict.optionA.startIndex,
                              end: conflict.optionA.endIndex,
                              kind: "conflict",
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <Crosshair className="h-3 w-3" aria-hidden="true" />
                          <span>Trace</span>
                        </button>
                      </div>
                      <p className="font-medium text-on-surface">
                        {conflict.optionA.label}
                      </p>
                      <p className="mt-1 text-xs italic text-on-surface-variant">
                        &ldquo;{conflict.optionA.quote}&rdquo;
                      </p>
                    </div>

                    <div
                      className={cn(
                        "rounded-lg border p-3.5 text-sm",
                        conflict.resolution === "chose_b"
                          ? "border-primary bg-primary-fixed/40"
                          : "border-outline-variant/70 bg-surface-container-lowest",
                      )}
                    >
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-on-surface-variant">
                          Statement B
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleTraceSpan({
                              start: conflict.optionB.startIndex,
                              end: conflict.optionB.endIndex,
                              kind: "conflict",
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <Crosshair className="h-3 w-3" aria-hidden="true" />
                          <span>Trace</span>
                        </button>
                      </div>
                      <p className="font-medium text-on-surface">
                        {conflict.optionB.label}
                      </p>
                      <p className="mt-1 text-xs italic text-on-surface-variant">
                        &ldquo;{conflict.optionB.quote}&rdquo;
                      </p>
                    </div>
                  </div>

                  {conflict.resolution === "client_clarification" &&
                  conflict.resolvedValue ? (
                    <p className="mt-4 text-xs text-on-surface-variant">
                      Resolved via client clarification:{" "}
                      <strong className="text-on-surface">
                        {conflict.resolvedValue}
                      </strong>
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          conflict.resolution === "chose_a"
                            ? "default"
                            : "secondary"
                        }
                        onClick={() =>
                          setState((prev) =>
                            resolveConflictInState(prev, conflict.id, "chose_a"),
                          )
                        }
                      >
                        Use A (confirm with client)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          conflict.resolution === "chose_b"
                            ? "default"
                            : "secondary"
                        }
                        onClick={() =>
                          setState((prev) =>
                            resolveConflictInState(prev, conflict.id, "chose_b"),
                          )
                        }
                      >
                        Use B (confirm with client)
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={
                          conflict.resolution === "unresolved"
                            ? "default"
                            : "ghost"
                        }
                        onClick={() =>
                          setState((prev) =>
                            resolveConflictInState(
                              prev,
                              conflict.id,
                              "unresolved",
                            ),
                          )
                        }
                      >
                        Keep unresolved (To be confirmed)
                      </Button>
                    </div>
                  )}
                </article>
              ))}
            </section>
          )}

          {state.scopeCreepItems.length > 0 && (
            <section
              aria-labelledby="scope-creep-heading"
              className="mb-8 space-y-3"
            >
              <div className="flex items-center gap-2">
                <GitCompareArrows
                  className="h-5 w-5 text-primary"
                  aria-hidden="true"
                />
                <h2
                  id="scope-creep-heading"
                  className="font-headline text-2xl font-bold text-on-surface"
                >
                  Scope Creep vs. Approved Baseline (
                  {state.scopeCreepItems.length})
                </h2>
              </div>

              {state.scopeCreepItems.map((item) => (
                <article
                  key={item.id}
                  className="rounded-xl border border-primary/30 bg-surface-container-lowest p-5 vibrant-card-shadow"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="conflict">
                        {item.status === "new_request"
                          ? "New Request (Out of Baseline)"
                          : item.status === "approved_change"
                            ? "Approved Change"
                            : "Deferred to Phase 2"}
                      </Badge>
                      <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
                        {BRIEF_CATEGORIES[item.category].label}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleTraceSpan({
                          start: item.startIndex,
                          end: item.endIndex,
                          kind: "partial",
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Crosshair className="h-3 w-3" aria-hidden="true" />
                      <span>Trace</span>
                    </button>
                  </div>

                  <h3 className="font-headline text-lg font-bold text-on-surface">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm text-on-surface-variant">
                    {item.description}
                  </p>
                  <p className="mt-1.5 text-xs italic text-on-surface-variant">
                    Quoted: &ldquo;{item.quote}&rdquo;
                  </p>

                  <div className="mt-3 grid grid-cols-1 gap-2 rounded-lg bg-surface-container-low p-3 text-xs sm:grid-cols-2">
                    <p className="text-on-surface-variant">
                      <strong className="text-on-surface">Cost impact:</strong>{" "}
                      {item.costImplication}
                    </p>
                    <p className="text-on-surface-variant">
                      <strong className="text-on-surface">
                        Deadline impact:
                      </strong>{" "}
                      {item.deadlineImplication}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {(
                      [
                        { key: "new_request", label: "Flag as New Request" },
                        { key: "approved_change", label: "Approve Addition" },
                        { key: "deferred", label: "Defer to Later" },
                      ] as Array<{ key: ScopeCreepStatus; label: string }>
                    ).map((opt) => (
                      <Button
                        key={opt.key}
                        type="button"
                        size="sm"
                        variant={
                          item.status === opt.key ? "default" : "secondary"
                        }
                        onClick={() =>
                          setState((prev) =>
                            updateScopeCreepStatusInState(
                              prev,
                              item.id,
                              opt.key,
                            ),
                          )
                        }
                      >
                        {opt.label}
                      </Button>
                    ))}
                  </div>
                </article>
              ))}
            </section>
          )}

          {state.risks.length > 0 && (
            <section
              aria-labelledby="risks-heading"
              className="mb-8 space-y-3"
            >
              <div className="flex items-center gap-2">
                <ShieldAlert
                  className="h-5 w-5 text-secondary"
                  aria-hidden="true"
                />
                <h2
                  id="risks-heading"
                  className="font-headline text-2xl font-bold text-on-surface"
                >
                  Delivery Risks ({state.risks.length})
                </h2>
              </div>

              <div className="space-y-3">
                {state.risks.map((risk) => (
                  <article
                    key={risk.id}
                    className="rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-5 vibrant-card-shadow"
                  >
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            risk.severity === "High"
                              ? "conflict"
                              : risk.severity === "Medium"
                                ? "unclear"
                                : "neutral"
                          }
                        >
                          {risk.severity} Risk
                        </Badge>
                        <h3 className="font-headline text-base font-bold text-on-surface">
                          {risk.title}
                        </h3>
                      </div>

                      {risk.startIndex !== null && risk.endIndex !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            handleTraceSpan({
                              start: risk.startIndex as number,
                              end: risk.endIndex as number,
                              kind: "partial",
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                        >
                          <Crosshair className="h-3 w-3" aria-hidden="true" />
                          <span>Trace</span>
                        </button>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-on-surface-variant">
                      <strong className="font-semibold text-on-surface">
                        Why it matters:
                      </strong>{" "}
                      {risk.whyItMatters}
                    </p>
                  </article>
                ))}
              </div>
            </section>
          )}

          {/* Filter Pills */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
            <div
              aria-label="Filter findings"
              className="flex flex-wrap items-center gap-2"
              role="group"
            >
              {filterButtons.map((btn) => {
                const active = filter === btn.key;
                return (
                  <button
                    key={btn.key}
                    type="button"
                    onClick={() => setFilter(btn.key)}
                    aria-pressed={active}
                    className={cn(
                      "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
                      active
                        ? "bg-primary text-on-primary shadow-sm"
                        : cn(
                            "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant",
                            btn.hoverStyle,
                          ),
                    )}
                  >
                    {btn.label} ({btn.count})
                  </button>
                );
              })}
            </div>

            {!showAddForm && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAddForm(true)}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add point manually</span>
              </Button>
            )}
          </div>

          {showAddForm && (
            <Card className="mb-6 p-5">
              <form onSubmit={handleAddManualPoint} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-headline text-lg font-bold text-on-surface">
                    Add point (labeled Edited by you)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddForm(false)}
                    className="text-xs font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-point-category"
                      className="mb-1 block text-xs font-semibold text-on-surface-variant"
                    >
                      Category
                    </label>
                    <select
                      id="new-point-category"
                      value={newPointCategory}
                      onChange={(e) =>
                        setNewPointCategory(e.target.value as BriefCategory)
                      }
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      {CATEGORY_KEYS.map((key) => (
                        <option key={key} value={key}>
                          {BRIEF_CATEGORIES[key].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="new-point-status"
                      className="mb-1 block text-xs font-semibold text-on-surface-variant"
                    >
                      Status
                    </label>
                    <select
                      id="new-point-status"
                      value={newPointStatus}
                      onChange={(e) =>
                        setNewPointStatus(
                          e.target.value as "Confirmed" | "Partially Specified",
                        )
                      }
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    >
                      <option value="Confirmed">Confirmed</option>
                      <option value="Partially Specified">
                        Partially Specified
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="new-point-label"
                      className="mb-1 block text-xs font-semibold text-on-surface-variant"
                    >
                      Point title
                    </label>
                    <input
                      id="new-point-label"
                      type="text"
                      required
                      value={newPointLabel}
                      onChange={(e) => setNewPointLabel(e.target.value)}
                      placeholder="e.g. Menu page"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-point-value"
                      className="mb-1 block text-xs font-semibold text-on-surface-variant"
                    >
                      Brief value
                    </label>
                    <input
                      id="new-point-value"
                      type="text"
                      required
                      value={newPointValue}
                      onChange={(e) => setNewPointValue(e.target.value)}
                      placeholder="e.g. Seasonal menu page"
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <Button type="submit" size="sm">
                    Save point
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {groupedCategories.length === 0 ? (
            <Card className="p-8 text-center text-sm text-on-surface-variant">
              No points match this filter.
            </Card>
          ) : (
            <div className="space-y-6">
              {groupedCategories.map(({ category, points }) => (
                <section
                  key={category.key}
                  aria-labelledby={`cat-${category.key}`}
                  className="space-y-3"
                >
                  <h3
                    id={`cat-${category.key}`}
                    className="border-b border-outline-variant/50 pb-1.5 text-xs font-bold uppercase tracking-wider text-on-surface-variant"
                  >
                    {category.label}
                  </h3>

                  <div className="space-y-3.5">
                    {points.map((point) => {
                      const isEditing = editingDraft?.pointId === point.id;
                      const isTraced = activePointId === point.id;
                      const canTrace =
                        point.startIndex !== null && point.endIndex !== null;

                      const cardStatusStyle =
                        point.status === "Confirmed"
                          ? "bg-emerald-50/60 border-emerald-200 hover:border-emerald-400"
                          : point.status === "Partially Specified"
                            ? "bg-amber-50/70 border-amber-200 hover:border-amber-400"
                            : "bg-rose-50/70 border-rose-200 hover:border-rose-400";

                      return (
                        <article
                          key={point.id}
                          className={cn(
                            "rounded-xl border p-5 vibrant-card-shadow transition-all duration-150",
                            cardStatusStyle,
                            isTraced && "ring-2 ring-primary ring-offset-1",
                          )}
                        >
                          {isEditing && editingDraft ? (
                            <form
                              onSubmit={handleSaveEdit}
                              className="space-y-4"
                            >
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <label
                                    htmlFor={`edit-status-${point.id}`}
                                    className="mb-1 block text-xs font-semibold text-on-surface-variant"
                                  >
                                    Status
                                  </label>
                                  <select
                                    id={`edit-status-${point.id}`}
                                    value={editingDraft.status}
                                    onChange={(e) =>
                                      setEditingDraft({
                                        ...editingDraft,
                                        status: e.target.value as PointStatus,
                                      })
                                    }
                                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                  >
                                    <option value="Confirmed">Confirmed</option>
                                    <option value="Partially Specified">
                                      Partially Specified
                                    </option>
                                    <option value="Missing">Missing</option>
                                  </select>
                                </div>

                                <div>
                                  <label
                                    htmlFor={`edit-label-${point.id}`}
                                    className="mb-1 block text-xs font-semibold text-on-surface-variant"
                                  >
                                    Label
                                  </label>
                                  <input
                                    id={`edit-label-${point.id}`}
                                    type="text"
                                    required
                                    value={editingDraft.label}
                                    onChange={(e) =>
                                      setEditingDraft({
                                        ...editingDraft,
                                        label: e.target.value,
                                      })
                                    }
                                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                  />
                                </div>
                              </div>

                              {editingDraft.status !== "Missing" && (
                                <div>
                                  <label
                                    htmlFor={`edit-value-${point.id}`}
                                    className="mb-1 block text-xs font-semibold text-on-surface-variant"
                                  >
                                    Value for brief
                                  </label>
                                  <input
                                    id={`edit-value-${point.id}`}
                                    type="text"
                                    required
                                    value={editingDraft.value}
                                    onChange={(e) =>
                                      setEditingDraft({
                                        ...editingDraft,
                                        value: e.target.value,
                                      })
                                    }
                                    placeholder="Enter clarified requirement..."
                                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                                  />
                                </div>
                              )}

                              <p className="flex items-center gap-1.5 text-xs text-on-surface-variant">
                                <AlertTriangle
                                  className="h-3.5 w-3.5 text-primary"
                                  aria-hidden="true"
                                />
                                Saving marks this point &ldquo;Edited by
                                you&rdquo; and never cites it as a client quote.
                              </p>

                              <div className="flex justify-end gap-2">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setEditingDraft(null)}
                                >
                                  Cancel
                                </Button>
                                <Button type="submit" size="sm">
                                  Save change
                                </Button>
                              </div>
                            </form>
                          ) : (
                            <>
                              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <PointStatusBadge status={point.status} />
                                  <ProvenanceBadge origin={point.origin} />
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {canTrace && (
                                    <button
                                      type="button"
                                      onClick={() => handleTracePoint(point.id)}
                                      aria-pressed={isTraced}
                                      aria-label={`Trace quote for ${point.label}`}
                                      className={cn(
                                        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
                                        isTraced
                                          ? "bg-primary text-on-primary"
                                          : "bg-white/70 text-primary hover:bg-white",
                                      )}
                                    >
                                      <Crosshair
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>
                                        {isTraced ? "Tracing" : "Trace"}
                                      </span>
                                    </button>
                                  )}

                                  <button
                                    type="button"
                                    onClick={() => startEditing(point)}
                                    aria-label={`Edit ${point.label}`}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white/70 px-2.5 py-1 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-white hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                                  >
                                    <Pencil
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      {point.status === "Missing"
                                        ? "Fill in"
                                        : "Edit"}
                                    </span>
                                  </button>
                                </div>
                              </div>

                              <h4 className="mb-1 text-base font-semibold text-on-surface">
                                {point.label}
                              </h4>

                              {point.value && point.value !== point.label && (
                                <p className="mb-1.5 text-sm font-medium text-on-surface">
                                  {point.value}
                                </p>
                              )}

                              {point.quote && (
                                <p className="mb-1.5 text-xs text-on-surface-variant">
                                  Source excerpt:{" "}
                                  <span className="italic text-on-surface">
                                    &ldquo;{point.quote}&rdquo;
                                  </span>
                                </p>
                              )}

                              <p className="text-sm text-on-surface-variant">
                                {point.reason}
                              </p>
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </section>
      </div>

      <ChangeHistoryPanel entries={state.changeHistory} />
    </main>
  );
}

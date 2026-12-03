"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import { FormatToggle } from "@/components/FormatToggle";
import { ProvenanceBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBriefExport, type CopyFormat } from "@/lib/export-formatters";
import { TO_BE_CONFIRMED, type BriefCategory } from "@/lib/schemas";
import {
  addChecklistItemInState,
  removeChecklistItemInState,
  toggleChecklistItemInState,
  updateBriefFieldInState,
} from "@/lib/state-mutations";
import { cn } from "@/lib/utils";

export default function BriefPage() {
  const { hydrated, state, setState } = useBriefReady();
  const [copyFormat, setCopyFormat] = React.useState<CopyFormat>("markdown");
  const [copied, setCopied] = React.useState(false);

  const [editingCategory, setEditingCategory] =
    React.useState<BriefCategory | null>(null);
  const [editingValue, setEditingValue] = React.useState("");
  const [showDatePicker, setShowDatePicker] = React.useState(false);
  const [dateInput, setDateInput] = React.useState("");

  const [showAddDeliverable, setShowAddDeliverable] = React.useState(false);
  const [newDeliverableText, setNewDeliverableText] = React.useState("");

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10 sm:px-8">
        <p className="text-sm text-on-surface-variant">Loading project brief…</p>
      </main>
    );
  }

  if (state.mode === "idle") {
    return (
      <EmptyAnalysisState
        heading="No project brief drafted yet"
        description="Start by pasting a client message on the Request screen. BriefReady builds your editable brief and deliverables checklist strictly from confirmed requirements."
      />
    );
  }

  const checkedCount = state.checklist.filter((item) => item.checked).length;

  const handleCopyBrief = async () => {
    const exported = formatBriefExport(state, copyFormat);
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(exported);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const startFieldEdit = (category: BriefCategory, currentValue: string) => {
    setEditingCategory(category);
    setEditingValue(currentValue === TO_BE_CONFIRMED ? "" : currentValue);
  };

  const commitFieldEdit = (category: BriefCategory) => {
    setState((prev) => updateBriefFieldInState(prev, category, editingValue));
    setEditingCategory(null);
    setEditingValue("");
  };

  const handleSaveDate = () => {
    if (dateInput) {
      const dateObj = new Date(`${dateInput}T00:00:00`);
      const formatted = dateObj.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      setState((prev) => updateBriefFieldInState(prev, "deadline", formatted));
    }
    setShowDatePicker(false);
    setDateInput("");
  };

  const handleAddDeliverable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeliverableText.trim()) {
      return;
    }
    setState((prev) => addChecklistItemInState(prev, newDeliverableText));
    setNewDeliverableText("");
    setShowAddDeliverable(false);
  };

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-10 sm:px-8">
      <div className="mb-10 flex flex-col justify-between gap-6 border-b border-outline-variant/60 pb-8 md:flex-row md:items-end">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-primary">
            STEP 3 OF 4 · PROJECT SCOPE &amp; ALIGNMENT
          </p>
          <h1 className="font-headline text-4xl font-semibold tracking-tight text-on-surface md:text-5xl">
            Project Brief
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-on-surface-variant">
            Generated strictly from confirmed points. Anything unclear or missing
            stays marked &ldquo;To be confirmed&rdquo; until you or the client
            resolves it.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <FormatToggle
            value={copyFormat}
            onChange={setCopyFormat}
            label="Brief copy format"
          />
          <Button type="button" onClick={handleCopyBrief}>
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy Brief</span>
              </>
            )}
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/questions">
              <span>Questions</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-col items-start gap-8 lg:flex-row">
        <section
          aria-labelledby="structured-brief-heading"
          className="w-full lg:w-[60%]"
        >
          <Card className="p-6 sm:p-8">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-outline-variant/60 pb-5">
              <h2
                id="structured-brief-heading"
                className="font-headline text-2xl font-semibold text-on-surface"
              >
                Structured Brief
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs text-on-surface-variant">
                <Pencil className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Tap any field to edit
              </span>
            </div>

            <div className="divide-y divide-outline-variant/40">
              {state.briefFields.map((field) => {
                const isEditing = editingCategory === field.category;
                const isUnresolved =
                  field.origin === "to_be_confirmed" ||
                  field.value === TO_BE_CONFIRMED;
                const hasUnresolvedConflict = state.conflicts.some(
                  (c) =>
                    c.category === field.category &&
                    c.resolution === "unresolved",
                );

                return (
                  <div key={field.category} className="py-4 first:pt-0 last:pb-0">
                    <div className="mb-1.5 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-on-surface-variant">
                        {field.label}
                      </span>
                      <ProvenanceBadge origin={field.origin} />
                    </div>

                    {isEditing ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          aria-label={`Edit ${field.label}`}
                          autoFocus
                          value={editingValue}
                          onChange={(e) => setEditingValue(e.target.value)}
                          onBlur={() => commitFieldEdit(field.category)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              commitFieldEdit(field.category);
                            } else if (e.key === "Escape") {
                              setEditingCategory(null);
                              setEditingValue("");
                            }
                          }}
                          placeholder="Leave blank to reset to To be confirmed"
                          className="w-full rounded-lg border border-primary bg-surface-container-lowest px-3 py-2 text-base font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                        />
                        <p className="text-xs text-on-surface-variant">
                          Saved edits are labeled &ldquo;Edited by you&rdquo;.
                        </p>
                      </div>
                    ) : field.category === "deadline" && showDatePicker ? (
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <input
                          type="date"
                          aria-label="Select launch date"
                          value={dateInput}
                          onChange={(e) => setDateInput(e.target.value)}
                          className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                        <Button type="button" size="sm" onClick={handleSaveDate}>
                          Save
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowDatePicker(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            startFieldEdit(field.category, field.value)
                          }
                          aria-label={`Edit ${field.label}`}
                          className="group -mx-3 flex flex-1 items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                        >
                          {isUnresolved ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-3 py-1 text-xs font-semibold text-on-secondary-container">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{TO_BE_CONFIRMED}</span>
                            </span>
                          ) : (
                            <span className="text-base font-medium text-on-surface">
                              {field.value}
                            </span>
                          )}
                          <Pencil
                            className="h-4 w-4 shrink-0 text-outline opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                            aria-hidden="true"
                          />
                        </button>

                        {field.category === "deadline" && (
                          <button
                            type="button"
                            onClick={() => setShowDatePicker(true)}
                            className="text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
                          >
                            {isUnresolved ? "Set date" : "Change date"}
                          </button>
                        )}
                      </div>
                    )}

                    {hasUnresolvedConflict && (
                      <p className="mt-1.5 text-xs text-tertiary">
                        Possible conflict in original request —{" "}
                        <Link
                          href="/review"
                          className="font-semibold underline hover:text-primary"
                        >
                          resolve on Review
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </section>

        <aside
          aria-labelledby="deliverables-heading"
          className="w-full rounded-xl border border-outline-variant/60 bg-surface-container-low p-6 sm:p-8 sahara-shadow lg:w-[40%]"
        >
          <div className="mb-6 flex items-center justify-between gap-3 border-b border-outline-variant/60 pb-5">
            <h2
              id="deliverables-heading"
              className="font-headline text-2xl font-semibold text-on-surface"
            >
              Deliverables Checklist
            </h2>
            <span className="inline-flex items-center rounded-full bg-primary-fixed px-2.5 py-1 text-xs font-semibold text-on-primary-fixed-variant">
              {checkedCount} of {state.checklist.length}
            </span>
          </div>

          {state.checklist.length === 0 ? (
            <p className="mb-6 rounded-lg border border-outline-variant/50 bg-surface-container-lowest p-4 text-sm text-on-surface-variant">
              No confirmed deliverables yet. Confirm scope items on Review or add
              one below.
            </p>
          ) : (
            <ul className="mb-6 space-y-3">
              {state.checklist.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-outline-variant/50 bg-surface-container-lowest p-3 transition-colors hover:border-primary/50"
                >
                  <label className="flex flex-1 cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={() =>
                        setState((prev) =>
                          toggleChecklistItemInState(prev, item.id),
                        )
                      }
                      className="mt-0.5 h-4 w-4 rounded border-outline text-primary accent-primary focus:ring-primary/40"
                    />
                    <span className="space-y-1">
                      <span
                        className={cn(
                          "block text-sm font-medium",
                          item.checked
                            ? "line-through text-on-surface-variant"
                            : "text-on-surface",
                        )}
                      >
                        {item.text}
                      </span>
                      <ProvenanceBadge origin={item.origin} />
                    </span>
                  </label>

                  <button
                    type="button"
                    aria-label={`Remove ${item.text}`}
                    onClick={() =>
                      setState((prev) =>
                        removeChecklistItemInState(prev, item.id),
                      )
                    }
                    className="rounded p-1 text-on-surface-variant hover:bg-error-container/50 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {showAddDeliverable ? (
            <form onSubmit={handleAddDeliverable} className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="New deliverable"
                  autoFocus
                  value={newDeliverableText}
                  onChange={(e) => setNewDeliverableText(e.target.value)}
                  placeholder="Enter deliverable..."
                  className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                />
                <Button type="submit" size="sm">
                  Add
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setShowAddDeliverable(false);
                    setNewDeliverableText("");
                  }}
                >
                  Cancel
                </Button>
              </div>
              <p className="text-xs text-on-surface-variant">
                New items are labeled &ldquo;Added by you&rdquo;.
              </p>
            </form>
          ) : (
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={() => setShowAddDeliverable(true)}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>+ Add item</span>
            </Button>
          )}
        </aside>
      </div>
    </main>
  );
}

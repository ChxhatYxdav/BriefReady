"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  FileText,
  HelpCircle,
  Pencil,
  Plus,
  Printer,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { ChangeHistoryPanel } from "@/components/ChangeHistoryPanel";
import { ConfirmedBriefSheet } from "@/components/ConfirmedBriefSheet";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import { FormatToggle } from "@/components/FormatToggle";
import { ProvenanceBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { downloadConfirmedBriefDocx } from "@/lib/docx-export";
import {
  buildConfirmedBriefDocument,
  formatBriefExport,
  type CopyFormat,
} from "@/lib/export-formatters";
import {
  BRIEF_CATEGORIES,
  TO_BE_CONFIRMED,
  type BriefCategory,
} from "@/lib/schemas";
import {
  addChecklistItemInState,
  removeChecklistItemInState,
  toggleChecklistItemInState,
  updateBriefFieldInState,
  updateExecutiveSummaryInState,
} from "@/lib/state-mutations";
import { cn } from "@/lib/utils";

export default function BriefPage() {
  const { hydrated, state, setState } = useBriefReady();
  const [copyFormat, setCopyFormat] = React.useState<CopyFormat>("markdown");
  const [copied, setCopied] = React.useState(false);
  const [downloadingDocx, setDownloadingDocx] = React.useState(false);
  const [docxDownloaded, setDocxDownloaded] = React.useState(false);
  const [docxError, setDocxError] = React.useState<string | null>(null);

  const [editingExec, setEditingExec] = React.useState(false);
  const [execDraft, setExecDraft] = React.useState("");

  const [editingCategory, setEditingCategory] =
    React.useState<BriefCategory | null>(null);
  const [editingValue, setEditingValue] = React.useState("");
  const [showDatePicker, setShowDatePicker] = React.useState(false);
  const [dateInput, setDateInput] = React.useState("");

  const [showAddDeliverable, setShowAddDeliverable] = React.useState(false);
  const [newDeliverableText, setNewDeliverableText] = React.useState("");

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 md:px-10 md:py-12">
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
  const openQuestions = state.questions.filter((q) => !q.resolved);
  const confirmedDoc = buildConfirmedBriefDocument(state);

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

  const handleExportDocx = async () => {
    setDocxError(null);
    setDownloadingDocx(true);
    try {
      await downloadConfirmedBriefDocx(state);
      setDocxDownloaded(true);
      setTimeout(() => setDocxDownloaded(false), 2500);
    } catch {
      setDocxError("Could not generate the DOCX file. Please try again.");
    } finally {
      setDownloadingDocx(false);
    }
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

  const commitExecEdit = () => {
    if (execDraft.trim()) {
      setState((prev) => updateExecutiveSummaryInState(prev, execDraft));
    }
    setEditingExec(false);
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
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 md:px-10 md:py-10 print:p-0">
      <div className="hidden print:block">
        <ConfirmedBriefSheet doc={confirmedDoc} />
      </div>

      <div className="print:hidden">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            Step 3 · Scope Document
          </span>
          <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface leading-[1.15] md:text-4xl mb-2">
            Structured Project Brief
          </h1>
          <p className="text-sm text-on-surface-variant md:text-base">
            Click any field on the left to edit inline. Track deliverables on
            the right.
          </p>
          <p className="mt-1.5 text-xs text-on-surface-variant">
            DOCX and Print / Save PDF exports include Confirmed items only
            (&ldquo;To be confirmed&rdquo; for everything else) and preserve
            Hinglish/Devanagari script via Unicode DOCX &amp; browser print.
          </p>
          {docxError && (
            <p
              role="alert"
              className="mt-2 text-xs font-semibold text-secondary"
            >
              {docxError}
            </p>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center gap-3 shrink-0">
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
          <Button
            type="button"
            variant="secondary"
            onClick={handleExportDocx}
            disabled={downloadingDocx}
          >
            {docxDownloaded ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>DOCX Downloaded</span>
              </>
            ) : (
              <>
                <FileText className="h-4 w-4" aria-hidden="true" />
                <span>{downloadingDocx ? "Generating DOCX…" : "Export DOCX"}</span>
              </>
            )}
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/brief/print">
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/questions">
              <span>Questions</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Executive Summary Card */}
      <Card className="mb-8 p-6 md:p-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-headline text-xl font-bold text-on-surface">
              Executive Summary
            </h2>
            <ProvenanceBadge origin={state.executiveSummaryOrigin} />
          </div>
          {!editingExec && (
            <button
              type="button"
              onClick={() => {
                setExecDraft(state.executiveSummary);
                setEditingExec(true);
              }}
              className="no-print inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary-fixed/40 cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit summary</span>
            </button>
          )}
        </div>

        {editingExec ? (
          <div className="space-y-2">
            <textarea
              rows={3}
              aria-label="Edit Executive Summary"
              autoFocus
              value={execDraft}
              onChange={(e) => setExecDraft(e.target.value)}
              className="w-full rounded-lg border border-primary bg-surface-container-lowest px-3 py-2 text-sm leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setEditingExec(false)}
              >
                Cancel
              </Button>
              <Button type="button" size="sm" onClick={commitExecEdit}>
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm md:text-base leading-relaxed text-on-surface-variant">
            {state.executiveSummary || TO_BE_CONFIRMED}
          </p>
        )}
      </Card>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        <section
          aria-labelledby="structured-brief-heading"
          className="lg:col-span-7"
        >
          <Card className="p-6 md:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 pb-3">
              <h2
                id="structured-brief-heading"
                className="font-headline text-xl font-bold text-on-surface"
              >
                Project Summary
              </h2>
              <span className="no-print rounded-full bg-primary-fixed px-2.5 py-0.5 text-xs font-medium text-primary">
                Click any value to edit
              </span>
            </div>

            <div className="space-y-5">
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
                  <div key={field.category}>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">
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
                          className="w-full rounded-lg border border-primary bg-surface-container-lowest px-3 py-2 text-sm md:text-base text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                          className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                          className="group -mx-2.5 flex flex-1 items-center justify-between gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                        >
                          {isUnresolved ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{TO_BE_CONFIRMED}</span>
                            </span>
                          ) : (
                            <span className="text-sm md:text-base text-on-surface">
                              {field.value}
                            </span>
                          )}
                          <Pencil
                            className="no-print h-4 w-4 shrink-0 text-outline opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                            aria-hidden="true"
                          />
                        </button>

                        {field.category === "deadline" && (
                          <button
                            type="button"
                            onClick={() => setShowDatePicker(true)}
                            className="no-print text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
                          >
                            {isUnresolved ? "Set date" : "Change date"}
                          </button>
                        )}
                      </div>
                    )}

                    {hasUnresolvedConflict && (
                      <p className="mt-1 text-xs font-medium text-secondary">
                        Contradiction unresolved —{" "}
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

        <aside className="lg:col-span-5 space-y-6">
          <Card className="p-6 md:p-7">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-outline-variant/50 pb-3">
              <h2
                id="deliverables-heading"
                className="font-headline text-xl font-bold text-on-surface"
              >
                Deliverables Checklist
              </h2>
              <span className="rounded-full bg-primary-fixed px-2.5 py-1 text-xs font-bold tabular-nums text-primary">
                {checkedCount} of {state.checklist.length}
              </span>
            </div>

            {state.checklist.length === 0 ? (
              <p className="mb-5 rounded-lg border border-outline-variant/50 bg-surface-container-low p-4 text-sm text-on-surface-variant">
                No confirmed deliverables yet. Confirm scope items on Review or
                add one below.
              </p>
            ) : (
              <ul className="mb-5 space-y-3">
                {state.checklist.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-2"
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
                        className="mt-0.5 h-4 w-4 rounded border-outline-variant text-primary accent-primary focus:ring-primary"
                      />
                      <span className="space-y-1">
                        <span
                          className={cn(
                            "block text-sm",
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
                      className="no-print rounded p-1 text-on-surface-variant hover:bg-error-container/50 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {showAddDeliverable ? (
              <form onSubmit={handleAddDeliverable} className="no-print space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="New deliverable"
                    autoFocus
                    value={newDeliverableText}
                    onChange={(e) => setNewDeliverableText(e.target.value)}
                    placeholder="Enter deliverable..."
                    className="flex-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
              <button
                type="button"
                onClick={() => setShowAddDeliverable(true)}
                className="no-print inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-on-primary-fixed-variant transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>+ Add item</span>
              </button>
            )}
          </Card>

          <Card className="p-6 md:p-7">
            <h2 className="mb-4 font-headline text-xl font-bold text-on-surface">
              Risks &amp; Unresolved Questions
            </h2>

            {state.risks.length > 0 && (
              <div className="mb-5 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-secondary">
                  <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Risks ({state.risks.length})</span>
                </p>
                <ul className="space-y-2">
                  {state.risks.map((r) => (
                    <li
                      key={r.id}
                      className="rounded-lg bg-surface-container-low p-3 text-xs"
                    >
                      <div className="mb-1 flex items-center gap-2">
                        <Badge
                          variant={
                            r.severity === "High" ? "conflict" : "unclear"
                          }
                        >
                          {r.severity}
                        </Badge>
                        <span className="font-semibold text-on-surface">
                          {r.title}
                        </span>
                      </div>
                      <p className="text-on-surface-variant">{r.whyItMatters}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>Open Questions ({openQuestions.length})</span>
              </p>
              {openQuestions.length === 0 ? (
                <p className="text-xs text-on-surface-variant">
                  All client questions have been resolved.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-on-surface-variant">
                  {openQuestions.map((q) => (
                    <li key={q.id} className="leading-relaxed">
                      <strong className="text-on-surface">
                        [{q.priority} · {BRIEF_CATEGORIES[q.category].label}]
                      </strong>{" "}
                      {q.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <ChangeHistoryPanel
        entries={state.changeHistory}
        className="no-print"
      />
      </div>
    </main>
  );
}

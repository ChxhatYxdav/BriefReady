"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  History,
  Lightbulb,
  MessageSquarePlus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { ChangeHistoryPanel } from "@/components/ChangeHistoryPanel";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import { FormatToggle } from "@/components/FormatToggle";
import { ProvenanceBadge } from "@/components/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  formatQuestionsExport,
  type CopyFormat,
} from "@/lib/export-formatters";
import {
  BRIEF_CATEGORIES,
  CATEGORY_KEYS,
  type BriefCategory,
} from "@/lib/schemas";
import {
  addQuestionInState,
  editQuestionInState,
  recordQuestionAnswerInState,
  removeQuestionInState,
  reopenQuestionInState,
} from "@/lib/state-mutations";
import { cn } from "@/lib/utils";

type QuestionFilter = "all" | "open" | "resolved";

export default function QuestionsPage() {
  const { hydrated, state, setState } = useBriefReady();
  const [copyFormat, setCopyFormat] = React.useState<CopyFormat>("text");
  const [copied, setCopied] = React.useState(false);
  const [filter, setFilter] = React.useState<QuestionFilter>("all");

  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingText, setEditingText] = React.useState("");

  const [answeringId, setAnsweringId] = React.useState<string | null>(null);
  const [answerDraft, setAnswerDraft] = React.useState("");

  const [showAddForm, setShowAddForm] = React.useState(false);
  const [newCategory, setNewCategory] =
    React.useState<BriefCategory>("deliverables");
  const [newQuestionText, setNewQuestionText] = React.useState("");

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6 md:px-10 md:py-10">
        <p className="text-sm text-on-surface-variant">
          Loading client questions…
        </p>
      </main>
    );
  }

  if (state.mode === "idle") {
    return (
      <EmptyAnalysisState
        heading="No client questions generated yet"
        description="Paste and analyse a client request first to generate a prioritized list of questions for missing or partially specified details."
      />
    );
  }

  const openCount = state.questions.filter((q) => !q.resolved).length;
  const resolvedCount = state.questions.filter((q) => q.resolved).length;

  const visibleQuestions = state.questions.filter((q) => {
    if (filter === "open") return !q.resolved;
    if (filter === "resolved") return q.resolved;
    return true;
  });

  const handleCopyAll = async () => {
    const exported = formatQuestionsExport(state.questions, copyFormat);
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

  const handleSaveQuestionEdit = (questionId: string) => {
    if (editingText.trim()) {
      setState((prev) => editQuestionInState(prev, questionId, editingText));
    }
    setEditingId(null);
    setEditingText("");
  };

  const handleSaveClientAnswer = (e: React.FormEvent, questionId: string) => {
    e.preventDefault();
    if (!answerDraft.trim()) {
      return;
    }
    setState((prev) =>
      recordQuestionAnswerInState(prev, questionId, answerDraft),
    );
    setAnsweringId(null);
    setAnswerDraft("");
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionText.trim()) {
      return;
    }
    setState((prev) => addQuestionInState(prev, newCategory, newQuestionText));
    setNewQuestionText("");
    setShowAddForm(false);
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-6 md:px-10 md:py-10">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
            Step 4 · Alignment
          </span>
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface leading-[1.15] md:text-4xl">
              Client Questions
            </h1>
            <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-xs font-bold tabular-nums text-primary">
              {openCount} open · {resolvedCount} resolved
            </span>
          </div>
          <p className="text-sm text-on-surface-variant md:text-base">
            Clarify scope, timeline, and assets before sending your proposal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <FormatToggle
            value={copyFormat}
            onChange={setCopyFormat}
            label="Questions copy format"
          />
          <Button type="button" onClick={handleCopyAll}>
            {copied ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>Copy All Questions</span>
              </>
            )}
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/brief">
              <span>View Brief</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Filter pills for open vs resolved questions */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {(
          [
            { key: "all", label: `All (${state.questions.length})` },
            { key: "open", label: `Unresolved (${openCount})` },
            { key: "resolved", label: `Resolved (${resolvedCount})` },
          ] as Array<{ key: QuestionFilter; label: string }>
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={filter === item.key}
            onClick={() => setFilter(item.key)}
            className={cn(
              "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
              filter === item.key
                ? "bg-primary text-on-primary shadow-sm"
                : "border border-outline-variant/80 bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-primary",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {visibleQuestions.length === 0 ? (
        <Card className="p-8 text-center text-sm text-on-surface-variant">
          {state.questions.length === 0
            ? "All project categories are already confirmed — no open questions needed."
            : "No questions match this filter."}
        </Card>
      ) : (
        <div className="mb-6 space-y-4">
          {visibleQuestions.map((question) => {
            const isEditing = editingId === question.id;
            const isAnswering = answeringId === question.id;
            const linkedConflict = question.linkedConflictId
              ? state.conflicts.find((c) => c.id === question.linkedConflictId)
              : null;

            return (
              <article
                key={question.id}
                className={cn(
                  "group rounded-xl border p-5 md:p-6 vibrant-card-shadow transition-colors",
                  question.resolved
                    ? "border-emerald-200 bg-emerald-50/40"
                    : "border-outline-variant/70 bg-surface-container-lowest hover:border-primary/40",
                )}
              >
                <div className="mb-2.5 flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
                        question.priority === "High"
                          ? "bg-rose-100 text-secondary"
                          : question.priority === "Medium"
                            ? "bg-primary-fixed text-primary"
                            : "bg-surface-container text-on-surface-variant",
                      )}
                    >
                      {question.priority} Priority
                    </span>

                    {question.resolved ? (
                      <Badge variant="confirmed">
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span>Resolved</span>
                      </Badge>
                    ) : (
                      <Badge variant="neutral">Unresolved</Badge>
                    )}

                    <ProvenanceBadge origin={question.origin} />

                    {linkedConflict &&
                      (linkedConflict.resolution === "chose_a" ||
                        linkedConflict.resolution === "chose_b") && (
                        <Badge variant="conflict">
                          Chosen by you, confirm with client
                        </Badge>
                      )}
                  </div>

                  <div className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
                    {question.resolved && (
                      <button
                        type="button"
                        aria-label={`Reopen question: ${question.text}`}
                        onClick={() =>
                          setState((prev) =>
                            reopenQuestionInState(prev, question.id),
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold hover:text-primary cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Reopen</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Edit question: ${question.text}`}
                      onClick={() => {
                        setEditingId(question.id);
                        setEditingText(question.text);
                      }}
                      className="rounded-lg p-1.5 transition-colors hover:bg-surface-container-low hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove question: ${question.text}`}
                      onClick={() =>
                        setState((prev) =>
                          removeQuestionInState(prev, question.id),
                        )
                      }
                      className="rounded-lg p-1.5 transition-colors hover:bg-error-container hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mb-3 space-y-2">
                    <textarea
                      rows={2}
                      aria-label="Edit client question"
                      autoFocus
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full rounded-lg border border-primary bg-surface-container-lowest px-3 py-2 text-base text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditingId(null);
                          setEditingText("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleSaveQuestionEdit(question.id)}
                      >
                        Save
                      </Button>
                    </div>
                  </div>
                ) : (
                  <h2
                    className={cn(
                      "mb-3 text-base font-medium leading-relaxed",
                      question.resolved
                        ? "text-on-surface-variant line-through"
                        : "text-on-surface",
                    )}
                  >
                    {question.text}
                  </h2>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/50 bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface-variant">
                    <Lightbulb
                      className="h-3.5 w-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>
                      {BRIEF_CATEGORIES[question.category].label} ·{" "}
                      {question.reasonLabel}
                    </span>
                  </span>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setAnsweringId(isAnswering ? null : question.id);
                      setAnswerDraft(question.clientAnswer ?? "");
                    }}
                  >
                    <MessageSquarePlus
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    <span>
                      {question.clientAnswer
                        ? "Update client answer"
                        : "Record client answer"}
                    </span>
                  </Button>
                </div>

                {question.clientAnswer && !isAnswering && (
                  <div className="mt-4 rounded-lg border border-outline-variant/60 bg-surface-container-low p-4">
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                      <Badge variant="neutral">Client clarification</Badge>
                      <Link
                        href="/brief"
                        className="text-xs font-semibold text-primary hover:underline"
                      >
                        Updated in Brief →
                      </Link>
                    </div>
                    <p className="text-sm font-medium text-on-surface">
                      {question.clientAnswer}
                    </p>
                  </div>
                )}

                {isAnswering && (
                  <form
                    onSubmit={(e) => handleSaveClientAnswer(e, question.id)}
                    className="mt-4 space-y-3 rounded-lg border border-outline-variant bg-surface-container-low p-4"
                  >
                    <label
                      htmlFor={`answer-input-${question.id}`}
                      className="block text-xs font-semibold text-on-surface"
                    >
                      Client&apos;s reply (updates requirement, recalculates
                      status, and updates{" "}
                      {BRIEF_CATEGORIES[question.category].briefFieldLabel})
                    </label>
                    <textarea
                      id={`answer-input-${question.id}`}
                      rows={2}
                      required
                      autoFocus
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Type what the client replied..."
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setAnsweringId(null);
                          setAnswerDraft("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm">
                        Save &amp; update brief
                      </Button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div>
        {showAddForm ? (
          <Card className="p-6">
            <form onSubmit={handleAddQuestion} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-xl font-bold text-on-surface">
                  Add client question (labeled Added by you)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-xs font-medium text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div>
                <label
                  htmlFor="new-question-category"
                  className="mb-1 block text-xs font-semibold text-on-surface-variant"
                >
                  Category (sets priority automatically)
                </label>
                <select
                  id="new-question-category"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(e.target.value as BriefCategory)
                  }
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  {CATEGORY_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {BRIEF_CATEGORIES[key].label} (
                      {BRIEF_CATEGORIES[key].priorityLabel} Priority)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-question-text"
                  className="mb-1 block text-xs font-semibold text-on-surface-variant"
                >
                  Question for client
                </label>
                <textarea
                  id="new-question-text"
                  rows={2}
                  required
                  value={newQuestionText}
                  onChange={(e) => setNewQuestionText(e.target.value)}
                  placeholder="What question should we ask the client?"
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  Add question
                </Button>
              </div>
            </form>
          </Card>
        ) : (
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition-colors hover:text-on-primary-fixed-variant focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>+ Add another question</span>
          </button>
        )}
      </div>

      {/* Conversation & Answer History */}
      <section
        aria-labelledby="history-heading"
        className="mt-10 rounded-xl border border-outline-variant/70 bg-surface-container-lowest p-6 vibrant-card-shadow"
      >
        <div className="mb-4 flex items-center gap-2">
          <History className="h-5 w-5 text-primary" aria-hidden="true" />
          <h2
            id="history-heading"
            className="font-headline text-xl font-bold text-on-surface"
          >
            Conversation &amp; Answer History
          </h2>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-4">
            <p className="mb-1 text-xs font-bold uppercase tracking-wider text-on-surface-variant">
              Original Client Request
            </p>
            <p className="whitespace-pre-wrap text-sm italic text-on-surface">
              {state.originalText}
            </p>
          </div>

          {state.answerHistory.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              No client replies recorded yet. Answers saved above appear here in
              chronological order.
            </p>
          ) : (
            <ul className="space-y-3">
              {state.answerHistory.map((entry) => (
                <li
                  key={entry.id}
                  className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-4 text-sm"
                >
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span className="font-semibold text-on-surface">
                      {BRIEF_CATEGORIES[entry.category].label}
                    </span>
                    <span>
                      {new Date(entry.recordedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant">
                    Q: {entry.questionText}
                  </p>
                  <p className="mt-1 font-medium text-on-surface">
                    Client reply: {entry.answer}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <ChangeHistoryPanel entries={state.changeHistory} />
    </main>
  );
}

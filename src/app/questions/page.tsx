"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  Lightbulb,
  MessageSquarePlus,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import { FormatToggle } from "@/components/FormatToggle";
import { Badge } from "@/components/ui/badge";
import { ProvenanceBadge } from "@/components/StatusBadge";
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
} from "@/lib/state-mutations";
import { cn } from "@/lib/utils";

export default function QuestionsPage() {
  const { hydrated, state, setState } = useBriefReady();
  const [copyFormat, setCopyFormat] = React.useState<CopyFormat>("text");
  const [copied, setCopied] = React.useState(false);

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
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12 sm:px-8">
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
        description="Paste and analyse a client request first to generate a prioritized list of questions for unclear and missing decisions."
      />
    );
  }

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
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12 sm:px-8 md:py-16">
      <div className="mb-10 flex flex-col justify-between gap-6 border-b border-outline-variant/60 pb-8 sm:flex-row sm:items-end">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <p className="text-xs font-semibold tracking-widest text-primary">
              STEP 4 OF 4
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-outline-variant/60 bg-surface-container px-2.5 py-0.5 text-xs font-medium text-on-surface-variant">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              {state.questions.length}{" "}
              {state.questions.length === 1 ? "Question" : "Questions"}
            </span>
          </div>
          <h1 className="font-headline text-4xl font-semibold tracking-tight text-on-surface sm:text-5xl">
            Questions for Client
          </h1>
          <p className="mt-2.5 text-base text-on-surface-variant">
            Prioritized by scope &amp; deliverables, deadline &amp; budget,
            content &amp; responsibilities, then design. Record client replies
            below to update the brief.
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

      {state.questions.length === 0 ? (
        <Card className="p-8 text-center text-sm text-on-surface-variant">
          No open questions left. Add a question below if you still need to
          confirm something with the client.
        </Card>
      ) : (
        <div className="space-y-4">
          {state.questions.map((question) => {
            const isEditing = editingId === question.id;
            const isAnswering = answeringId === question.id;
            const linkedConflict = question.linkedConflictId
              ? state.conflicts.find((c) => c.id === question.linkedConflictId)
              : null;

            return (
              <article
                key={question.id}
                className="group rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-6 sm:p-7 sahara-shadow transition-colors hover:border-outline/60"
              >
                <div className="mb-3.5 flex items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        question.priority === "High"
                          ? "bg-tertiary-fixed text-on-tertiary-fixed-variant"
                          : question.priority === "Medium"
                            ? "bg-primary-fixed text-on-primary-fixed-variant"
                            : "bg-surface-container text-on-surface-variant",
                      )}
                    >
                      {question.priority} Priority
                    </span>
                    <ProvenanceBadge origin={question.origin} />
                    {linkedConflict &&
                      (linkedConflict.resolution === "chose_a" ||
                        linkedConflict.resolution === "chose_b") && (
                        <Badge variant="conflict">
                          Chosen by you, confirm with client
                        </Badge>
                      )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit question: ${question.text}`}
                      onClick={() => {
                        setEditingId(question.id);
                        setEditingText(question.text);
                      }}
                      className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-surface-container hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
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
                      className="rounded-lg p-1.5 text-on-surface-variant transition-colors hover:bg-error-container/50 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {isEditing ? (
                  <div className="mb-3.5 space-y-2">
                    <textarea
                      rows={2}
                      aria-label="Edit client question"
                      autoFocus
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      className="w-full rounded-lg border border-primary bg-surface-container-low px-3 py-2 text-base font-medium text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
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
                  <h2 className="mb-3.5 text-lg font-bold leading-snug text-on-surface">
                    {question.text}
                  </h2>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant/50 bg-surface-container-low px-2.5 py-1 text-xs font-medium text-on-surface-variant">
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
                      Client&apos;s reply (updates{" "}
                      {BRIEF_CATEGORIES[question.category].briefFieldLabel} as
                      &ldquo;Client clarification&rdquo;, never as an original
                      quote)
                    </label>
                    <textarea
                      id={`answer-input-${question.id}`}
                      rows={2}
                      required
                      autoFocus
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Type what the client replied..."
                      className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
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

      <div className="mt-6">
        {showAddForm ? (
          <Card className="p-6">
            <form onSubmit={handleAddQuestion} className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-xl font-semibold text-on-surface">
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
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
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
                  className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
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
            className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-outline-variant px-6 py-4 text-sm font-medium text-on-surface-variant transition-all duration-200 hover:border-primary hover:bg-surface-container-low/60 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>+ Add another question</span>
          </button>
        )}
      </div>
    </main>
  );
}

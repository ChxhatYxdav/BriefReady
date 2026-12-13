import {
  BRIEF_CATEGORIES,
  ORIGIN_LABELS,
  TO_BE_CONFIRMED,
  type BriefCategory,
  type BriefReadyState,
  type ClientQuestion,
} from "@/lib/schemas";

export type CopyFormat = "markdown" | "text";

export interface ConfirmedBriefFieldExport {
  category: BriefCategory;
  label: string;
  value: string;
  isConfirmed: boolean;
}

export interface ConfirmedChecklistExportItem {
  id: string;
  text: string;
  checked: boolean;
}

export interface ConfirmedScopeChangeExportItem {
  id: string;
  categoryLabel: string;
  title: string;
  description: string;
  costImplication: string;
  deadlineImplication: string;
}

export interface ConfirmedBriefDocument {
  title: string;
  exportedAtIso: string;
  confirmedFieldCount: number;
  totalFieldCount: number;
  executiveSummary: string;
  executiveSummaryConfirmed: boolean;
  fields: ConfirmedBriefFieldExport[];
  deliverables: ConfirmedChecklistExportItem[];
  deliverablesFallback: string | null;
  approvedScopeChanges: ConfirmedScopeChangeExportItem[];
}

function isFieldConfirmedForExport(
  field: BriefReadyState["briefFields"][number],
  unconfirmedConflictCategories: Set<BriefCategory>,
): boolean {
  const trimmed = field.value.trim();
  if (!trimmed || trimmed === TO_BE_CONFIRMED) {
    return false;
  }

  // "edited_by_you" and "client_clarification" explicitly override prior ambiguity;
  // "to_be_confirmed" and "chosen_by_you" ("Chosen by you, confirm with client") are not confirmed.
  if (field.origin === "edited_by_you" || field.origin === "client_clarification") {
    return true;
  }

  if (field.origin === "to_be_confirmed" || field.origin === "chosen_by_you") {
    return false;
  }

  return !unconfirmedConflictCategories.has(field.category);
}

/**
 * Builds a strict Confirmed-only snapshot of the Project Brief for DOCX and
 * Print-Friendly / PDF export.
 *
 * Rules:
 * - Only Confirmed fields, Confirmed deliverables, and explicitly Approved scope changes appear.
 * - Partially Specified wording, Missing items, unresolved or tentatively chosen conflicts
 *   ("chosen_by_you"), Delivery Risks, Unresolved Questions, and unapproved scope creep are excluded.
 * - Every non-confirmed section or category displays "To be confirmed".
 */
export function buildConfirmedBriefDocument(
  state: BriefReadyState,
  exportedAtIso = new Date().toISOString(),
): ConfirmedBriefDocument {
  const unconfirmedConflictCategories = new Set<BriefCategory>(
    state.conflicts
      .filter((c) => c.resolution !== "client_clarification")
      .map((c) => c.category),
  );

  const fields: ConfirmedBriefFieldExport[] = state.briefFields.map((field) => {
    const confirmed = isFieldConfirmedForExport(
      field,
      unconfirmedConflictCategories,
    );
    return {
      category: field.category,
      label: field.label,
      value: confirmed ? field.value.trim() : TO_BE_CONFIRMED,
      isConfirmed: confirmed,
    };
  });

  const confirmedFields = fields.filter((f) => f.isConfirmed);

  let executiveSummary = TO_BE_CONFIRMED;
  let executiveSummaryConfirmed = false;

  if (
    state.executiveSummaryOrigin === "edited_by_you" &&
    state.executiveSummary.trim() &&
    state.executiveSummary.trim() !== TO_BE_CONFIRMED
  ) {
    executiveSummary = state.executiveSummary.trim();
    executiveSummaryConfirmed = true;
  } else if (confirmedFields.length > 0) {
    const summaryParts = confirmedFields
      .slice(0, 5)
      .map((f) => `${f.label}: ${f.value}`);
    const remainder = confirmedFields.length - summaryParts.length;
    executiveSummary =
      remainder > 0
        ? `${summaryParts.join(". ")}. (+${remainder} additional confirmed specification${remainder === 1 ? "" : "s"} below.)`
        : `${summaryParts.join(". ")}.`;
    executiveSummaryConfirmed = true;
  }

  // Exclude quote-derived checklist items belonging to categories that currently have
  // an unconfirmed conflict unless overridden by explicit user edit or client clarification.
  const excludedDeliverableTexts = new Set<string>();
  for (const point of state.points) {
    if (
      unconfirmedConflictCategories.has(point.category) &&
      point.origin === "client_quote" &&
      point.value
    ) {
      excludedDeliverableTexts.add(point.value.trim().toLowerCase());
    }
  }

  const deliverables: ConfirmedChecklistExportItem[] = state.checklist
    .filter((item) => {
      if (item.origin !== "client_quote") {
        return true;
      }
      return !excludedDeliverableTexts.has(item.text.trim().toLowerCase());
    })
    .map((item) => ({
      id: item.id,
      text: item.text,
      checked: item.checked,
    }));

  const approvedScopeChanges: ConfirmedScopeChangeExportItem[] = (
    state.scopeCreepItems ?? []
  )
    .filter((item) => item.status === "approved_change")
    .map((item) => ({
      id: item.id,
      categoryLabel: BRIEF_CATEGORIES[item.category].label,
      title: item.title,
      description: item.description,
      costImplication: item.costImplication,
      deadlineImplication: item.deadlineImplication,
    }));

  return {
    title: "Project Brief",
    exportedAtIso,
    confirmedFieldCount: confirmedFields.length,
    totalFieldCount: fields.length,
    executiveSummary,
    executiveSummaryConfirmed,
    fields,
    deliverables,
    deliverablesFallback: deliverables.length === 0 ? TO_BE_CONFIRMED : null,
    approvedScopeChanges,
  };
}

function formatOriginSuffix(
  origin: BriefReadyState["briefFields"][number]["origin"],
): string {
  if (
    origin === "edited_by_you" ||
    origin === "client_clarification" ||
    origin === "chosen_by_you"
  ) {
    return ` [${ORIGIN_LABELS[origin]}]`;
  }
  return "";
}

/**
 * Formats the complete structured Project Brief (Executive Summary, all 14 brief
 * sections, Deliverables Checklist, Risks, and Open Questions) as Markdown or Plain Text.
 */
export function formatBriefExport(
  state: BriefReadyState,
  format: CopyFormat,
): string {
  const openQuestions = state.questions.filter((q) => !q.resolved);

  if (format === "markdown") {
    const fieldLines = state.briefFields.map((field) => {
      const value = field.value || TO_BE_CONFIRMED;
      return `- **${field.label}:** ${value}${formatOriginSuffix(field.origin)}`;
    });

    const checklistLines =
      state.checklist.length > 0
        ? state.checklist.map((item) => {
            const box = item.checked ? "[x]" : "[ ]";
            const suffix =
              item.origin === "added_by_you" ||
              item.origin === "edited_by_you" ||
              item.origin === "client_clarification"
                ? ` [${ORIGIN_LABELS[item.origin]}]`
                : "";
            return `- ${box} ${item.text}${suffix}`;
          })
        : ["- _No confirmed deliverables yet._"];

    const riskLines =
      state.risks.length > 0
        ? state.risks.map(
            (r) => `- **[${r.severity}] ${r.title}:** ${r.whyItMatters}`,
          )
        : ["- _No delivery risks identified._"];

    const questionLines =
      openQuestions.length > 0
        ? openQuestions.map(
            (q, idx) =>
              `${idx + 1}. **[${q.priority} · ${BRIEF_CATEGORIES[q.category].label}]** ${q.text}`,
          )
        : ["_No open questions._"];

    return [
      "# Project Brief",
      "",
      "## Executive Summary",
      "",
      state.executiveSummary || TO_BE_CONFIRMED,
      "",
      "## Brief Details",
      "",
      ...fieldLines,
      "",
      "## Deliverables Checklist",
      "",
      ...checklistLines,
      "",
      "## Delivery Risks",
      "",
      ...riskLines,
      "",
      "## Unresolved Questions",
      "",
      ...questionLines,
    ].join("\n");
  }

  const fieldLines = state.briefFields.map((field) => {
    const value = field.value || TO_BE_CONFIRMED;
    return `${field.label}: ${value}${formatOriginSuffix(field.origin)}`;
  });

  const checklistLines =
    state.checklist.length > 0
      ? state.checklist.map((item) => {
          const box = item.checked ? "[x]" : "[ ]";
          const suffix =
            item.origin === "added_by_you" ||
            item.origin === "edited_by_you" ||
            item.origin === "client_clarification"
              ? ` [${ORIGIN_LABELS[item.origin]}]`
              : "";
          return `${box} ${item.text}${suffix}`;
        })
      : ["No confirmed deliverables yet."];

  const riskLines =
    state.risks.length > 0
      ? state.risks.map((r) => `- [${r.severity}] ${r.title}: ${r.whyItMatters}`)
      : ["No delivery risks identified."];

  const questionLines =
    openQuestions.length > 0
      ? openQuestions.map((q, idx) => `${idx + 1}. [${q.priority}] ${q.text}`)
      : ["No open questions."];

  return [
    "PROJECT BRIEF",
    "",
    "EXECUTIVE SUMMARY",
    state.executiveSummary || TO_BE_CONFIRMED,
    "",
    "BRIEF DETAILS",
    ...fieldLines,
    "",
    "DELIVERABLES CHECKLIST",
    ...checklistLines,
    "",
    "DELIVERY RISKS",
    ...riskLines,
    "",
    "UNRESOLVED QUESTIONS",
    ...questionLines,
  ].join("\n");
}

/**
 * Formats the prioritized list of client questions as Markdown or Plain Text.
 */
export function formatQuestionsExport(
  questions: ClientQuestion[],
  format: CopyFormat,
): string {
  const openQuestions = questions.filter((q) => !q.resolved);
  const targetList = openQuestions.length > 0 ? openQuestions : questions;

  if (targetList.length === 0) {
    return format === "markdown"
      ? "# Questions for Client\n\n_No open questions._"
      : "QUESTIONS FOR CLIENT\n\nNo open questions.";
  }

  if (format === "markdown") {
    const lines = targetList.map((q, index) => {
      const categoryLabel = BRIEF_CATEGORIES[q.category].label;
      const statusSuffix = q.resolved ? " _(Resolved)_" : "";
      return `${index + 1}. **[${q.priority} · ${categoryLabel}]** ${q.text}${statusSuffix}`;
    });
    return ["# Questions for Client", "", ...lines].join("\n");
  }

  const lines = targetList.map((q, index) => `${index + 1}. ${q.text}`);
  return [
    "Hi,",
    "",
    "Before we begin, could you please clarify a few details?",
    "",
    ...lines,
    "",
    "Thanks!",
  ].join("\n");
}

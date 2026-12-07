import {
  BRIEF_CATEGORIES,
  ORIGIN_LABELS,
  TO_BE_CONFIRMED,
  type BriefReadyState,
  type ClientQuestion,
} from "@/lib/schemas";

export type CopyFormat = "markdown" | "text";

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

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
 * Formats the Structured Brief and Deliverables Checklist as Markdown or Plain Text.
 * Unresolved fields retain "To be confirmed", and user-edited/clarified entries
 * retain explicit provenance labels.
 */
export function formatBriefExport(
  state: BriefReadyState,
  format: CopyFormat,
): string {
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

    return [
      "# Project Brief",
      "",
      ...fieldLines,
      "",
      "## Deliverables Checklist",
      "",
      ...checklistLines,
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

  return [
    "PROJECT BRIEF",
    "",
    ...fieldLines,
    "",
    "DELIVERABLES CHECKLIST",
    "",
    ...checklistLines,
  ].join("\n");
}

/**
 * Formats the prioritized list of client questions as Markdown or Plain Text.
 */
export function formatQuestionsExport(
  questions: ClientQuestion[],
  format: CopyFormat,
): string {
  if (questions.length === 0) {
    return format === "markdown"
      ? "# Questions for Client\n\n_No open questions._"
      : "QUESTIONS FOR CLIENT\n\nNo open questions.";
  }

  if (format === "markdown") {
    const lines = questions.map((q, index) => {
      const categoryLabel = BRIEF_CATEGORIES[q.category].label;
      return `${index + 1}. **[${q.priority} · ${categoryLabel}]** ${q.text}`;
    });
    return ["# Questions for Client", "", ...lines].join("\n");
  }

  const lines = questions.map((q, index) => {
    return `${index + 1}. ${q.text}`;
  });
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

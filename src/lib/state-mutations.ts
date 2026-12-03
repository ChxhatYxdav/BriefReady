import {
  generateBriefFields,
  generateDeliverablesChecklist,
} from "@/lib/brief-generator";
import {
  BRIEF_CATEGORIES,
  TO_BE_CONFIRMED,
  type BriefCategory,
  type BriefReadyState,
  type ChecklistItem,
  type PointStatus,
  type VerifiedPoint,
} from "@/lib/schemas";

function mergeChecklistPreservingUserItems(
  points: VerifiedPoint[],
  state: BriefReadyState,
): ChecklistItem[] {
  let counter = 0;
  const generated = generateDeliverablesChecklist(
    points,
    state.conflicts,
    () => {
      counter += 1;
      return `chk-${Date.now()}-${counter}`;
    },
  );

  // Preserve checked states for matching text and keep any user-added items.
  const previousCheckedByText = new Map(
    state.checklist.map((item) => [item.text.toLowerCase(), item.checked]),
  );
  const mergedGenerated = generated.map((item) => ({
    ...item,
    checked: previousCheckedByText.get(item.text.toLowerCase()) ?? false,
  }));

  const seenTexts = new Set(
    mergedGenerated.map((item) => item.text.toLowerCase()),
  );
  const userAdded = state.checklist.filter(
    (item) =>
      item.origin === "added_by_you" &&
      !seenTexts.has(item.text.toLowerCase()),
  );

  return [...mergedGenerated, ...userAdded];
}

function mergeBriefFieldsPreservingClarifications(
  points: VerifiedPoint[],
  state: BriefReadyState,
): BriefReadyState["briefFields"] {
  const generated = generateBriefFields(points, state.conflicts);
  const previousByCategory = new Map(
    state.briefFields.map((field) => [field.category, field]),
  );

  return generated.map((field) => {
    const prev = previousByCategory.get(field.category);
    if (!prev) {
      return field;
    }

    // Preserve explicit user-typed brief edits or client clarifications unless
    // the new generated field itself already carries a client clarification.
    if (
      (prev.origin === "edited_by_you" ||
        prev.origin === "client_clarification") &&
      field.origin !== "client_clarification"
    ) {
      return prev;
    }

    return field;
  });
}

export interface UpdatePointInput {
  pointId: string;
  status: PointStatus;
  label: string;
  value: string | null;
  reason?: string;
}

/**
 * Updates an extracted point based on user input on the Review screen.
 * Change 2 invariant: any point edited, re-labeled, or moved from Missing to
 * Confirmed is marked "edited_by_you" and stripped of any original quote.
 */
export function updatePointInState(
  state: BriefReadyState,
  input: UpdatePointInput,
): BriefReadyState {
  const trimmedLabel = input.label.trim();
  const trimmedValue = input.value?.trim() ?? "";

  const nextPoints: VerifiedPoint[] = state.points.map((point) => {
    if (point.id !== input.pointId) {
      return point;
    }

    if (input.status === "Missing") {
      return {
        ...point,
        status: "Missing",
        label: trimmedLabel || BRIEF_CATEGORIES[point.category].label,
        value: null,
        quote: null,
        startIndex: null,
        endIndex: null,
        reason:
          input.reason?.trim() ||
          `Marked missing by you for ${BRIEF_CATEGORIES[point.category].label.toLowerCase()}.`,
        origin: "edited_by_you",
        flaggedVagueTerms: [],
      };
    }

    return {
      ...point,
      status: input.status,
      label: trimmedLabel || point.label,
      value: trimmedValue || trimmedLabel || TO_BE_CONFIRMED,
      quote: null,
      startIndex: null,
      endIndex: null,
      reason: input.reason?.trim() || point.reason,
      origin: "edited_by_you",
      flaggedVagueTerms: input.status === "Confirmed" ? [] : point.flaggedVagueTerms,
    };
  });

  return {
    ...state,
    points: nextPoints,
    briefFields: mergeBriefFieldsPreservingClarifications(nextPoints, state),
    checklist: mergeChecklistPreservingUserItems(nextPoints, state),
    hasUserEdits: true,
  };
}

export interface AddManualPointInput {
  category: BriefCategory;
  status: "Confirmed" | "Unclear";
  label: string;
  value: string;
}

/**
 * Adds a user-entered point (e.g. in Manual Mode or Review) labeled "edited_by_you"
 * with no original client quote, and removes any redundant Missing placeholder for
 * that category.
 */
export function addManualPointInState(
  state: BriefReadyState,
  input: AddManualPointInput,
): BriefReadyState {
  const trimmedLabel = input.label.trim();
  const trimmedValue = input.value.trim();
  if (!trimmedLabel || !trimmedValue) {
    return state;
  }

  const newPoint: VerifiedPoint = {
    id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category: input.category,
    status: input.status,
    label: trimmedLabel,
    value: trimmedValue,
    quote: null,
    startIndex: null,
    endIndex: null,
    reason: "Added manually by you.",
    origin: "edited_by_you",
    flaggedVagueTerms: [],
  };

  const withoutMissingForCategory = state.points.filter(
    (point) => !(point.category === input.category && point.status === "Missing"),
  );
  const nextPoints = [...withoutMissingForCategory, newPoint];

  return {
    ...state,
    points: nextPoints,
    briefFields: mergeBriefFieldsPreservingClarifications(nextPoints, state),
    checklist: mergeChecklistPreservingUserItems(nextPoints, state),
    hasUserEdits: true,
  };
}

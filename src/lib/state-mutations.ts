import {
  generateBriefFields,
  generateDeliverablesChecklist,
} from "@/lib/brief-generator";
import { sortQuestionsByPriority } from "@/lib/questions-priority";
import {
  BRIEF_CATEGORIES,
  TO_BE_CONFIRMED,
  type BriefCategory,
  type BriefReadyState,
  type ChecklistItem,
  type ClientQuestion,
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


/**
 * Updates a Structured Brief field directly.
 * User edits are marked "edited_by_you" (or "to_be_confirmed" if cleared)
 * and never masquerade as client quotes.
 */
export function updateBriefFieldInState(
  state: BriefReadyState,
  category: BriefCategory,
  nextValue: string,
): BriefReadyState {
  const trimmed = nextValue.trim();
  const isUnresolved = !trimmed || trimmed === TO_BE_CONFIRMED;

  const briefFields = state.briefFields.map((field) => {
    if (field.category !== category) {
      return field;
    }
    return {
      ...field,
      value: isUnresolved ? TO_BE_CONFIRMED : trimmed,
      origin: isUnresolved ? ("to_be_confirmed" as const) : ("edited_by_you" as const),
    };
  });

  return {
    ...state,
    briefFields,
    hasUserEdits: true,
  };
}

export function toggleChecklistItemInState(
  state: BriefReadyState,
  itemId: string,
): BriefReadyState {
  return {
    ...state,
    checklist: state.checklist.map((item) =>
      item.id === itemId ? { ...item, checked: !item.checked } : item,
    ),
    hasUserEdits: true,
  };
}

/** Appends a user-created deliverable labeled "Added by you". */
export function addChecklistItemInState(
  state: BriefReadyState,
  text: string,
): BriefReadyState {
  const trimmed = text.trim();
  if (!trimmed) {
    return state;
  }

  const newItem: ChecklistItem = {
    id: `chk-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: trimmed,
    checked: false,
    origin: "added_by_you",
  };

  return {
    ...state,
    checklist: [...state.checklist, newItem],
    hasUserEdits: true,
  };
}

export function removeChecklistItemInState(
  state: BriefReadyState,
  itemId: string,
): BriefReadyState {
  return {
    ...state,
    checklist: state.checklist.filter((item) => item.id !== itemId),
    hasUserEdits: true,
  };
}

export function editQuestionInState(
  state: BriefReadyState,
  questionId: string,
  nextText: string,
): BriefReadyState {
  const trimmed = nextText.trim();
  if (!trimmed) {
    return state;
  }

  return {
    ...state,
    questions: state.questions.map((q) =>
      q.id === questionId
        ? { ...q, text: trimmed, origin: "edited_by_you" }
        : q,
    ),
    hasUserEdits: true,
  };
}

export function removeQuestionInState(
  state: BriefReadyState,
  questionId: string,
): BriefReadyState {
  return {
    ...state,
    questions: state.questions.filter((q) => q.id !== questionId),
    hasUserEdits: true,
  };
}

/** Adds a custom client question labeled "Added by you" and keeps priority order. */
export function addQuestionInState(
  state: BriefReadyState,
  category: BriefCategory,
  text: string,
): BriefReadyState {
  const trimmed = text.trim();
  if (!trimmed) {
    return state;
  }

  const meta = BRIEF_CATEGORIES[category];
  const newQuestion: ClientQuestion = {
    id: `q-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category,
    priority: meta.priorityLabel,
    priorityRank: meta.priorityRank,
    text: trimmed,
    reasonLabel: `${meta.label} clarification`,
    origin: "added_by_you",
    linkedConflictId: null,
    clientAnswer: null,
    answeredAt: null,
  };

  return {
    ...state,
    questions: sortQuestionsByPriority([...state.questions, newQuestion]),
    hasUserEdits: true,
  };
}


/**
 * Records a client's answer to a question (Improvement 2: Answer and update).
 * Labels the updated brief field as "client_clarification", resolves any linked
 * conflict with client confirmation, and never presents the answer as an original quote.
 */
export function recordQuestionAnswerInState(
  state: BriefReadyState,
  questionId: string,
  answerText: string,
): BriefReadyState {
  const trimmed = answerText.trim();
  if (!trimmed) {
    return state;
  }

  const targetQuestion = state.questions.find((q) => q.id === questionId);
  if (!targetQuestion) {
    return state;
  }

  const nowIso = new Date().toISOString();

  const nextQuestions = state.questions.map((q) =>
    q.id === questionId
      ? { ...q, clientAnswer: trimmed, answeredAt: nowIso }
      : q,
  );

  const nextConflicts = targetQuestion.linkedConflictId
    ? state.conflicts.map((conflict) =>
        conflict.id === targetQuestion.linkedConflictId
          ? {
              ...conflict,
              resolution: "client_clarification" as const,
              resolvedValue: trimmed,
            }
          : conflict,
      )
    : state.conflicts;

  const nextBriefFields = state.briefFields.map((field) => {
    if (field.category !== targetQuestion.category) {
      return field;
    }
    return {
      ...field,
      value: trimmed,
      origin: "client_clarification" as const,
      clarificationNote: trimmed,
    };
  });

  const isDeliverableCategory =
    targetQuestion.category === "deliverables" ||
    targetQuestion.category === "pages" ||
    targetQuestion.category === "features";

  let nextChecklist = state.checklist;
  if (isDeliverableCategory) {
    const alreadyExists = state.checklist.some(
      (item) => item.text.toLowerCase() === trimmed.toLowerCase(),
    );
    if (!alreadyExists) {
      nextChecklist = [
        ...state.checklist,
        {
          id: `chk-clar-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed,
          checked: false,
          origin: "client_clarification",
        },
      ];
    }
  }

  return {
    ...state,
    conflicts: nextConflicts,
    briefFields: nextBriefFields,
    checklist: nextChecklist,
    questions: nextQuestions,
    hasUserEdits: true,
  };
}

/**
 * Resolves or unresolves a detected conflict (Improvement 3 + Change 3).
 * Choosing Option A or B labels the brief field "chosen_by_you" ("Chosen by you,
 * confirm with client") and keeps the linked client question open until a client
 * clarification is recorded. Unresolved conflicts force the brief field to "To be confirmed".
 */
export function resolveConflictInState(
  state: BriefReadyState,
  conflictId: string,
  resolution: "unresolved" | "chose_a" | "chose_b",
): BriefReadyState {
  const nextConflicts = state.conflicts.map((conflict) => {
    if (conflict.id !== conflictId) {
      return conflict;
    }

    if (resolution === "unresolved") {
      return {
        ...conflict,
        resolution: "unresolved" as const,
        resolvedValue: null,
      };
    }

    const chosenLabel =
      resolution === "chose_a"
        ? conflict.optionA.label
        : conflict.optionB.label;

    return {
      ...conflict,
      resolution,
      resolvedValue: chosenLabel,
    };
  });

  const stateWithConflicts: BriefReadyState = {
    ...state,
    conflicts: nextConflicts,
  };

  return {
    ...stateWithConflicts,
    briefFields: mergeBriefFieldsPreservingClarifications(
      state.points,
      stateWithConflicts,
    ),
    checklist: mergeChecklistPreservingUserItems(
      state.points,
      stateWithConflicts,
    ),
    hasUserEdits: true,
  };
}

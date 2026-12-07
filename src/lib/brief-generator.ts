import {
  BRIEF_CATEGORIES,
  CATEGORY_KEYS,
  TO_BE_CONFIRMED,
  type BriefCategory,
  type BriefField,
  type BriefFieldOrigin,
  type ChecklistItem,
  type ChecklistOrigin,
  type ConflictItem,
  type VerifiedPoint,
} from "@/lib/schemas";

const DELIVERABLE_CATEGORIES = new Set<BriefCategory>([
  "deliverables",
  "pages",
  "features",
]);

function deduplicateStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const val of values) {
    const trimmed = val.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

function resolveFieldOrigin(points: VerifiedPoint[]): BriefFieldOrigin {
  if (points.some((p) => p.origin === "client_clarification")) {
    return "client_clarification";
  }
  if (points.some((p) => p.origin === "edited_by_you")) {
    return "edited_by_you";
  }
  return "client_quote";
}

function resolveChecklistOrigin(point: VerifiedPoint): ChecklistOrigin {
  if (point.origin === "client_clarification") {
    return "client_clarification";
  }
  if (point.origin === "edited_by_you") {
    return "edited_by_you";
  }
  return "client_quote";
}

/**
 * Generates a concise executive summary strictly from confirmed facts (never inventing
 * unconfirmed dates, budgets, or scope).
 */
export function generateExecutiveSummary(
  briefFields: BriefField[],
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  modelSummary?: string,
): { summary: string; origin: BriefFieldOrigin } {
  const fieldByCat = new Map(briefFields.map((f) => [f.category, f]));
  const confirmedCount = points.filter((p) => p.status === "Confirmed").length;
  const partialCount = points.filter(
    (p) => p.status === "Partially Specified",
  ).length;
  const missingCount = points.filter((p) => p.status === "Missing").length;
  const unresolvedConflicts = conflicts.filter(
    (c) => c.resolution === "unresolved",
  ).length;

  const hasClarifications = briefFields.some(
    (f) => f.origin === "client_clarification",
  );
  const hasUserEdits = briefFields.some((f) => f.origin === "edited_by_you");

  if (confirmedCount === 0 && !hasClarifications && !hasUserEdits) {
    return {
      summary: `No project requirements are confirmed yet (${partialCount} partially specified, ${missingCount} missing). Clarify key scope, deadline, and budget details with the client before starting.`,
      origin: "to_be_confirmed",
    };
  }

  if (modelSummary && modelSummary.trim().length > 0 && !hasClarifications && !hasUserEdits) {
    return {
      summary: modelSummary.trim(),
      origin: "client_quote",
    };
  }

  const parts: string[] = [];
  const scope = fieldByCat.get("project_scope");
  const pages = fieldByCat.get("pages");
  const features = fieldByCat.get("features");
  const deadline = fieldByCat.get("deadline");
  const budget = fieldByCat.get("budget");

  if (scope && scope.value !== TO_BE_CONFIRMED) {
    parts.push(`Objective: ${scope.value}.`);
  }
  if (pages && pages.value !== TO_BE_CONFIRMED) {
    parts.push(`Pages: ${pages.value}.`);
  }
  if (features && features.value !== TO_BE_CONFIRMED) {
    parts.push(`Key features: ${features.value}.`);
  }
  if (deadline && deadline.value !== TO_BE_CONFIRMED) {
    parts.push(`Target deadline: ${deadline.value}.`);
  }
  if (budget && budget.value !== TO_BE_CONFIRMED) {
    parts.push(`Approved budget: ${budget.value}.`);
  }

  const openCount = partialCount + missingCount + unresolvedConflicts;
  if (openCount > 0) {
    parts.push(
      `${partialCount} partially specified, ${missingCount} missing, and ${unresolvedConflicts} unresolved conflict(s) still require alignment.`,
    );
  }

  const origin: BriefFieldOrigin = hasClarifications
    ? "client_clarification"
    : hasUserEdits
      ? "edited_by_you"
      : "client_quote";

  return {
    summary: parts.join(" "),
    origin,
  };
}

/**
 * Generates the 14-category Structured Brief strictly from Confirmed points and
 * resolved conflicts. Partially Specified, Missing, and unresolved-conflict fields read "To be confirmed".
 */
export function generateBriefFields(
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
): BriefField[] {
  const conflictsByCategory = new Map<BriefCategory, ConflictItem[]>();
  for (const conflict of conflicts) {
    const existing = conflictsByCategory.get(conflict.category) ?? [];
    existing.push(conflict);
    conflictsByCategory.set(conflict.category, existing);
  }

  return CATEGORY_KEYS.map((category) => {
    const meta = BRIEF_CATEGORIES[category];
    const categoryConflicts = conflictsByCategory.get(category) ?? [];

    const unresolvedConflict = categoryConflicts.find(
      (c) => c.resolution === "unresolved",
    );
    if (unresolvedConflict) {
      return {
        category,
        label: meta.briefFieldLabel,
        value: TO_BE_CONFIRMED,
        origin: "to_be_confirmed",
        sourcePointIds: [],
        clarificationNote: null,
      };
    }

    const clarifiedConflict = categoryConflicts.find(
      (c) => c.resolution === "client_clarification" && c.resolvedValue,
    );
    if (clarifiedConflict && clarifiedConflict.resolvedValue) {
      return {
        category,
        label: meta.briefFieldLabel,
        value: clarifiedConflict.resolvedValue,
        origin: "client_clarification",
        sourcePointIds: [],
        clarificationNote: clarifiedConflict.resolvedValue,
      };
    }

    const chosenConflict = categoryConflicts.find(
      (c) =>
        (c.resolution === "chose_a" || c.resolution === "chose_b") &&
        c.resolvedValue,
    );
    if (chosenConflict && chosenConflict.resolvedValue) {
      return {
        category,
        label: meta.briefFieldLabel,
        value: chosenConflict.resolvedValue,
        origin: "chosen_by_you",
        sourcePointIds: [],
        clarificationNote: null,
      };
    }

    const confirmedPoints = points.filter(
      (point) =>
        point.category === category &&
        point.status === "Confirmed" &&
        point.value !== null,
    );

    if (confirmedPoints.length === 0) {
      return {
        category,
        label: meta.briefFieldLabel,
        value: TO_BE_CONFIRMED,
        origin: "to_be_confirmed",
        sourcePointIds: [],
        clarificationNote: null,
      };
    }

    const uniqueValues = deduplicateStrings(
      confirmedPoints.map((point) => point.value as string),
    );
    const origin = resolveFieldOrigin(confirmedPoints);
    const clarificationPoint = confirmedPoints.find(
      (p) => p.origin === "client_clarification",
    );

    return {
      category,
      label: meta.briefFieldLabel,
      value: uniqueValues.join("; "),
      origin,
      sourcePointIds: confirmedPoints.map((point) => point.id),
      clarificationNote: clarificationPoint ? clarificationPoint.value : null,
    };
  });
}

/**
 * Generates Deliverables Checklist items strictly from Confirmed points in
 * deliverables, pages, and features. Partially Specified and Missing items are never included.
 */
export function generateDeliverablesChecklist(
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  createId: () => string,
): ChecklistItem[] {
  const unresolvedConflictCategories = new Set(
    conflicts
      .filter((c) => c.resolution === "unresolved")
      .map((c) => c.category),
  );

  const seen = new Set<string>();
  const items: ChecklistItem[] = [];

  for (const point of points) {
    if (
      point.status !== "Confirmed" ||
      !DELIVERABLE_CATEGORIES.has(point.category) ||
      unresolvedConflictCategories.has(point.category) ||
      !point.value
    ) {
      continue;
    }

    const trimmed = point.value.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) {
      continue;
    }

    seen.add(key);
    items.push({
      id: createId(),
      text: trimmed,
      checked: false,
      origin: resolveChecklistOrigin(point),
    });
  }

  return items;
}

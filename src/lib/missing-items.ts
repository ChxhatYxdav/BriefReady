import {
  BRIEF_CATEGORIES,
  CATEGORY_KEYS,
  type ConflictItem,
  type VerifiedPoint,
} from "@/lib/schemas";

/**
 * Compares verified points and conflicts against the fixed 14-category list.
 * Any category without at least one Confirmed, Partially Specified, or Conflict item is marked Missing.
 * Missing points strictly carry no quote and no value.
 */
export function buildMissingCategoryPoints(
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  createId: () => string,
): VerifiedPoint[] {
  const coveredCategories = new Set(
    points
      .filter((point) => point.status !== "Missing")
      .map((point) => point.category),
  );

  for (const conflict of conflicts) {
    coveredCategories.add(conflict.category);
  }

  const missingPoints: VerifiedPoint[] = [];

  for (const category of CATEGORY_KEYS) {
    if (coveredCategories.has(category)) {
      continue;
    }

    const meta = BRIEF_CATEGORIES[category];
    missingPoints.push({
      id: createId(),
      category,
      status: "Missing",
      label: meta.label,
      value: null,
      quote: null,
      startIndex: null,
      endIndex: null,
      reason: `No confirmed or partially specified details provided for ${meta.label.toLowerCase()}.`,
      origin: "missing_check",
      flaggedVagueTerms: [],
    });
  }

  return missingPoints;
}

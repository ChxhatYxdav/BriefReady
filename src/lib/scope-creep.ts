import { verifyQuote } from "@/lib/quote-verifier";
import {
  BRIEF_CATEGORIES,
  type ModelScopeCreepCandidate,
  type ScopeCreepItem,
  type VerifiedPoint,
} from "@/lib/schemas";

/**
 * Compares a new client message against an agreed baseline scope.
 * Uses verified model scope-creep items plus deterministic detection of
 * newly introduced confirmed/partially-specified requirements that were not
 * present in `baselineScopeText`.
 */
export function buildScopeCreepItems(
  originalText: string,
  baselineScopeText: string,
  points: VerifiedPoint[],
  modelScopeCreep: ModelScopeCreepCandidate[],
  createId: () => string,
): ScopeCreepItem[] {
  const trimmedBaseline = baselineScopeText.trim();
  if (!trimmedBaseline) {
    return [];
  }

  const normalizedBaseline = trimmedBaseline.toLowerCase();
  const items: ScopeCreepItem[] = [];
  const seenQuotes = new Set<string>();

  for (const candidate of modelScopeCreep) {
    const span = verifyQuote(originalText, candidate.quote);
    if (!span) {
      continue;
    }

    const quoteKey = span.quote.toLowerCase();
    if (seenQuotes.has(quoteKey)) {
      continue;
    }
    seenQuotes.add(quoteKey);

    items.push({
      id: createId(),
      category: candidate.category,
      title: candidate.title,
      description: candidate.description,
      quote: span.quote,
      startIndex: span.startIndex,
      endIndex: span.endIndex,
      costImplication: candidate.costImplication,
      deadlineImplication: candidate.deadlineImplication,
      status: "new_request",
    });
  }

  // Deterministic check for newly requested pages/features/deliverables absent from baseline.
  const scopeCategories = new Set([
    "deliverables",
    "pages",
    "features",
    "technical_requirements",
    "revisions",
  ]);

  for (const point of points) {
    if (
      point.status === "Missing" ||
      !scopeCategories.has(point.category) ||
      !point.quote ||
      point.startIndex === null ||
      point.endIndex === null
    ) {
      continue;
    }

    const quoteKey = point.quote.toLowerCase();
    if (seenQuotes.has(quoteKey)) {
      continue;
    }

    // Check if core words of the extracted value/label already appear in the baseline scope.
    const checkTokens = (point.value ?? point.label)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 4);

    if (checkTokens.length === 0) {
      continue;
    }

    const alreadyInBaseline = checkTokens.every((token) =>
      normalizedBaseline.includes(token),
    );
    if (alreadyInBaseline) {
      continue;
    }

    seenQuotes.add(quoteKey);
    const meta = BRIEF_CATEGORIES[point.category];
    items.push({
      id: createId(),
      category: point.category,
      title: `New ${meta.label.toLowerCase()} addition: ${point.label}`,
      description: `"${point.value ?? point.label}" was requested in the new message but not found in the original agreed scope.`,
      quote: point.quote,
      startIndex: point.startIndex,
      endIndex: point.endIndex,
      costImplication:
        "Potential additional effort/cost — quote a change order before starting.",
      deadlineImplication:
        "May extend the agreed delivery timeline unless existing scope is traded off.",
      status: "new_request",
    });
  }

  return items;
}

import {
  generateBriefFields,
  generateDeliverablesChecklist,
} from "@/lib/brief-generator";
import { buildMissingCategoryPoints } from "@/lib/missing-items";
import { buildPrioritizedQuestions } from "@/lib/questions-priority";
import { verifyQuote } from "@/lib/quote-verifier";
import {
  type BriefReadyState,
  type ConflictItem,
  type ModelAnalysisOutput,
  type VerifiedPoint,
} from "@/lib/schemas";
import {
  createSeparateUnclearVaguePoints,
  doesMeaningDependOnVagueWord,
  findVagueTerms,
} from "@/lib/vague-words";

function makeIdGenerator(prefix = "item"): () => string {
  let counter = 0;
  return () => {
    counter += 1;
    return `${prefix}-${counter}`;
  };
}

/**
 * Runs the deterministic verification pipeline over raw model candidates:
 * 1. Verifies every candidate quote against `originalText` (discards unverified ones).
 * 2. Applies whole-word vague-word checks (splitting modifier-only vague words into
 *    separate Unclear points, or downgrading points whose meaning depends on vague wording).
 * 3. Verifies both quotes of any candidate conflict (discards unverified conflicts).
 * 4. Fills uncovered categories from the fixed 11-category list as Missing.
 * 5. Builds the Brief, Deliverables Checklist, and priority-ordered Client Questions.
 */
export function runVerifiedAnalysisPipeline(
  originalText: string,
  modelOutput: ModelAnalysisOutput,
  options?: { idPrefix?: string; analyzedAt?: string },
): BriefReadyState {
  const nextId = makeIdGenerator(options?.idPrefix ?? "br");
  let discardedQuotesCount = 0;
  const verifiedPoints: VerifiedPoint[] = [];

  for (const candidate of modelOutput.points) {
    const span = verifyQuote(originalText, candidate.quote);
    if (!span) {
      discardedQuotesCount += 1;
      continue;
    }

    const vagueMatches = findVagueTerms(span.quote);
    const dependsOnVague = doesMeaningDependOnVagueWord(
      {
        label: candidate.label,
        value: candidate.value,
        quote: span.quote,
        dependsOnVagueWord: candidate.dependsOnVagueWord,
      },
      vagueMatches,
    );

    const finalStatus =
      candidate.status === "Unclear" || dependsOnVague
        ? "Unclear"
        : "Confirmed";

    const flaggedTerms =
      finalStatus === "Unclear"
        ? vagueMatches.map((m) => m.matchedText)
        : [];

    verifiedPoints.push({
      id: nextId(),
      category: candidate.category,
      status: finalStatus,
      label: candidate.label,
      value: candidate.value,
      quote: span.quote,
      startIndex: span.startIndex,
      endIndex: span.endIndex,
      reason:
        dependsOnVague && candidate.status === "Confirmed"
          ? `${candidate.reason} Flagged as Unclear because meaning depends on vague wording (${flaggedTerms.join(", ")}).`
          : candidate.reason,
      origin:
        finalStatus === "Unclear" && flaggedTerms.length > 0
          ? "vague_flag"
          : "client_quote",
      flaggedVagueTerms: flaggedTerms,
    });
  }

  // Emit separate Unclear points for vague modifiers inside clear quotes (e.g. "simple" in "a simple contact form")
  // and any vague terms the model skipped entirely.
  const separateVaguePoints = createSeparateUnclearVaguePoints(
    originalText,
    verifiedPoints,
    nextId,
  );
  const pointsWithVague = [...verifiedPoints, ...separateVaguePoints];

  // Verify both quotes of every candidate conflict.
  const verifiedConflicts: ConflictItem[] = [];
  for (const conflictCandidate of modelOutput.conflicts ?? []) {
    const spanA = verifyQuote(originalText, conflictCandidate.optionA.quote);
    const spanB = verifyQuote(originalText, conflictCandidate.optionB.quote);
    if (!spanA || !spanB) {
      discardedQuotesCount += 1;
      continue;
    }

    verifiedConflicts.push({
      id: nextId(),
      category: conflictCandidate.category,
      description: conflictCandidate.description,
      optionA: {
        label: conflictCandidate.optionA.label,
        quote: spanA.quote,
        startIndex: spanA.startIndex,
        endIndex: spanA.endIndex,
      },
      optionB: {
        label: conflictCandidate.optionB.label,
        quote: spanB.quote,
        startIndex: spanB.startIndex,
        endIndex: spanB.endIndex,
      },
      resolution: "unresolved",
      resolvedValue: null,
    });
  }

  const missingPoints = buildMissingCategoryPoints(
    pointsWithVague,
    verifiedConflicts,
    nextId,
  );
  const allPoints = [...pointsWithVague, ...missingPoints];

  const briefFields = generateBriefFields(allPoints, verifiedConflicts);
  const checklist = generateDeliverablesChecklist(
    allPoints,
    verifiedConflicts,
    nextId,
  );
  const questions = buildPrioritizedQuestions(
    allPoints,
    verifiedConflicts,
    modelOutput.questions ?? [],
    nextId,
  );

  return {
    version: 1,
    mode: "ai",
    originalText,
    discardedQuotesCount,
    manualModeReason: null,
    points: allPoints,
    conflicts: verifiedConflicts,
    briefFields,
    checklist,
    questions,
    hasUserEdits: false,
    lastAnalyzedAt: options?.analyzedAt ?? new Date().toISOString(),
  };
}

/**
 * Fallback deterministic pipeline used in Manual Mode when the model endpoint
 * fails, times out, or is not configured. Preserves the original request,
 * flags whole-word vague terms, marks uncovered categories Missing, and lets
 * the user fill in confirmed points manually.
 */
export function runManualAnalysisPipeline(
  originalText: string,
  reason: string,
  options?: { idPrefix?: string; analyzedAt?: string },
): BriefReadyState {
  const nextId = makeIdGenerator(options?.idPrefix ?? "manual");
  const vaguePoints = createSeparateUnclearVaguePoints(
    originalText,
    [],
    nextId,
  );
  const missingPoints = buildMissingCategoryPoints(vaguePoints, [], nextId);
  const allPoints = [...vaguePoints, ...missingPoints];

  return {
    version: 1,
    mode: "manual",
    originalText,
    discardedQuotesCount: 0,
    manualModeReason: reason,
    points: allPoints,
    conflicts: [],
    briefFields: generateBriefFields(allPoints, []),
    checklist: [],
    questions: buildPrioritizedQuestions(allPoints, [], [], nextId),
    hasUserEdits: false,
    lastAnalyzedAt: options?.analyzedAt ?? new Date().toISOString(),
  };
}

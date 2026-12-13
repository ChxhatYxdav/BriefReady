import {
  generateBriefFields,
  generateDeliverablesChecklist,
  generateExecutiveSummary,
} from "@/lib/brief-generator";
import { detectDeterministicConflicts } from "@/lib/contradiction-detector";
import { extractExplicitLabeledCues } from "@/lib/deterministic-cues";
import { buildMissingCategoryPoints } from "@/lib/missing-items";
import { buildPrioritizedQuestions } from "@/lib/questions-priority";
import { verifyQuote } from "@/lib/quote-verifier";
import { buildRiskAnalysis } from "@/lib/risk-analyzer";
import {
  type BriefCategory,
  type BriefReadyState,
  type ConflictItem,
  type ModelAnalysisOutput,
  type VerifiedPoint,
} from "@/lib/schemas";
import { buildScopeCreepItems } from "@/lib/scope-creep";
import {
  createSeparatePartiallySpecifiedVaguePoints,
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
 *    separate Partially Specified points, or downgrading points whose meaning depends on vague wording).
 * 3. Augments uncovered categories with explicit labeled cues (verbatim from `originalText`).
 * 4. Verifies model conflicts + runs deterministic contradiction detection.
 * 5. Fills uncovered categories from the fixed 14-category list as Missing.
 * 6. Runs Risk Analysis, Scope Creep detection (if baselineScopeText provided), Brief, Checklist, and Questions.
 */
export function runVerifiedAnalysisPipeline(
  originalText: string,
  modelOutput: ModelAnalysisOutput,
  options?: {
    idPrefix?: string;
    analyzedAt?: string;
    baselineScopeText?: string;
  },
): BriefReadyState {
  const nextId = makeIdGenerator(options?.idPrefix ?? "br");
  const baselineScopeText = options?.baselineScopeText?.trim() ?? "";
  let discardedQuotesCount = 0;
  const verifiedPoints: VerifiedPoint[] = [];
  const coveredCategories = new Set<BriefCategory>();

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
      candidate.status === "Partially Specified" || dependsOnVague
        ? "Partially Specified"
        : "Confirmed";

    const flaggedTerms =
      finalStatus === "Partially Specified"
        ? vagueMatches.map((m) => m.matchedText)
        : [];

    coveredCategories.add(candidate.category);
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
          ? `${candidate.reason} Marked Partially Specified because meaning depends on vague wording (${flaggedTerms.join(", ")}).`
          : candidate.reason,
      origin:
        finalStatus === "Partially Specified" && flaggedTerms.length > 0
          ? "vague_flag"
          : "client_quote",
      flaggedVagueTerms: flaggedTerms,
    });
  }

  // Deterministic cue backup: if the client explicitly labeled categories (e.g. "Budget: $5,000")
  // that the model skipped or whose quotes failed, recover them verbatim.
  const cueCandidates = extractExplicitLabeledCues(
    originalText,
    new Set(coveredCategories),
  );
  for (const cue of cueCandidates) {
    const span = verifyQuote(originalText, cue.quote);
    if (!span) {
      continue;
    }
    coveredCategories.add(cue.category);
    verifiedPoints.push({
      id: nextId(),
      category: cue.category,
      status: cue.status,
      label: cue.label,
      value: cue.value,
      quote: span.quote,
      startIndex: span.startIndex,
      endIndex: span.endIndex,
      reason: cue.reason,
      origin: cue.status === "Partially Specified" ? "vague_flag" : "client_quote",
      flaggedVagueTerms: findVagueTerms(span.quote).map((m) => m.matchedText),
    });
  }

  const separateVaguePoints = createSeparatePartiallySpecifiedVaguePoints(
    originalText,
    verifiedPoints,
    nextId,
  );
  const pointsWithVague = [...verifiedPoints, ...separateVaguePoints];

  // Verify model conflicts + run deterministic contradiction detection.
  const verifiedModelConflicts: ConflictItem[] = [];
  for (const conflictCandidate of modelOutput.conflicts ?? []) {
    const spanA = verifyQuote(originalText, conflictCandidate.optionA.quote);
    const spanB = verifyQuote(originalText, conflictCandidate.optionB.quote);
    if (!spanA || !spanB) {
      discardedQuotesCount += 1;
      continue;
    }

    verifiedModelConflicts.push({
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

  const allConflicts = detectDeterministicConflicts(
    originalText,
    verifiedModelConflicts,
    pointsWithVague,
    nextId,
  );

  const missingPoints = buildMissingCategoryPoints(
    pointsWithVague,
    allConflicts,
    nextId,
  );
  const allPoints = [...pointsWithVague, ...missingPoints];

  const risks = buildRiskAnalysis(
    originalText,
    allPoints,
    allConflicts,
    modelOutput.risks ?? [],
    nextId,
  );

  const scopeCreepItems = buildScopeCreepItems(
    originalText,
    baselineScopeText,
    allPoints,
    modelOutput.scopeCreep ?? [],
    nextId,
  );

  const briefFields = generateBriefFields(allPoints, allConflicts);
  const execSummary = generateExecutiveSummary(
    briefFields,
    allPoints,
    allConflicts,
    modelOutput.executiveSummary,
  );
  const checklist = generateDeliverablesChecklist(
    allPoints,
    allConflicts,
    nextId,
  );
  const questions = buildPrioritizedQuestions(
    allPoints,
    allConflicts,
    modelOutput.questions ?? [],
    nextId,
  );

  return {
    version: 2,
    mode: "ai",
    originalText,
    baselineScopeText,
    executiveSummary: execSummary.summary,
    executiveSummaryOrigin: execSummary.origin,
    discardedQuotesCount,
    manualModeReason: null,
    points: allPoints,
    conflicts: allConflicts,
    risks,
    scopeCreepItems,
    briefFields,
    checklist,
    questions,
    answerHistory: [],
    changeHistory: [],
    hasUserEdits: false,
    lastAnalyzedAt: options?.analyzedAt ?? new Date().toISOString(),
  };
}

/**
 * Fallback deterministic pipeline used in Manual Mode when the model endpoint
 * fails, times out, or is not configured. Preserves the original request,
 * extracts any explicit labeled cues, flags whole-word vague terms, detects
 * deterministic conflicts/risks/scope-creep, and marks uncovered categories Missing.
 */
export function runManualAnalysisPipeline(
  originalText: string,
  reason: string,
  options?: {
    idPrefix?: string;
    analyzedAt?: string;
    baselineScopeText?: string;
  },
): BriefReadyState {
  const nextId = makeIdGenerator(options?.idPrefix ?? "manual");
  const baselineScopeText = options?.baselineScopeText?.trim() ?? "";

  const cuePoints: VerifiedPoint[] = [];
  const cueCandidates = extractExplicitLabeledCues(originalText, new Set());
  for (const cue of cueCandidates) {
    const span = verifyQuote(originalText, cue.quote);
    if (!span) {
      continue;
    }
    cuePoints.push({
      id: nextId(),
      category: cue.category,
      status: cue.status,
      label: cue.label,
      value: cue.value,
      quote: span.quote,
      startIndex: span.startIndex,
      endIndex: span.endIndex,
      reason: cue.reason,
      origin: cue.status === "Partially Specified" ? "vague_flag" : "client_quote",
      flaggedVagueTerms: findVagueTerms(span.quote).map((m) => m.matchedText),
    });
  }

  const vaguePoints = createSeparatePartiallySpecifiedVaguePoints(
    originalText,
    cuePoints,
    nextId,
  );
  const pointsWithVague = [...cuePoints, ...vaguePoints];
  const conflicts = detectDeterministicConflicts(
    originalText,
    [],
    pointsWithVague,
    nextId,
  );
  const missingPoints = buildMissingCategoryPoints(
    pointsWithVague,
    conflicts,
    nextId,
  );
  const allPoints = [...pointsWithVague, ...missingPoints];

  const risks = buildRiskAnalysis(originalText, allPoints, conflicts, [], nextId);
  const scopeCreepItems = buildScopeCreepItems(
    originalText,
    baselineScopeText,
    allPoints,
    [],
    nextId,
  );
  const briefFields = generateBriefFields(allPoints, conflicts);
  const execSummary = generateExecutiveSummary(briefFields, allPoints, conflicts);
  const checklist = generateDeliverablesChecklist(allPoints, conflicts, nextId);
  const questions = buildPrioritizedQuestions(allPoints, conflicts, [], nextId);

  return {
    version: 2,
    mode: "manual",
    originalText,
    baselineScopeText,
    executiveSummary: execSummary.summary,
    executiveSummaryOrigin: execSummary.origin,
    discardedQuotesCount: 0,
    manualModeReason: reason,
    points: allPoints,
    conflicts,
    risks,
    scopeCreepItems,
    briefFields,
    checklist,
    questions,
    answerHistory: [],
    changeHistory: [],
    hasUserEdits: false,
    lastAnalyzedAt: options?.analyzedAt ?? new Date().toISOString(),
  };
}

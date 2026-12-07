import { verifyQuote } from "@/lib/quote-verifier";
import {
  type ConflictItem,
  type ModelRiskCandidate,
  type RiskItem,
  type VerifiedPoint,
} from "@/lib/schemas";

const COMPLEX_TECHNICAL_KEYWORDS =
  /\b(payment|stripe|checkout|booking|reservation|auth|login|portal|dashboard|cms|api|sync|integration|ecommerce|e-commerce|ordering)\b/i;

/**
 * Combines verified model risk candidates with deterministic risk analysis
 * covering unrealistic deadlines, budget overruns, missing dependencies,
 * delayed client content, unclear responsibilities, and technical risks.
 */
export function buildRiskAnalysis(
  originalText: string,
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  modelRisks: ModelRiskCandidate[],
  createId: () => string,
): RiskItem[] {
  const risks: RiskItem[] = [];
  const seenTypes = new Set<string>();

  for (const candidate of modelRisks) {
    let quote: string | null = null;
    let startIndex: number | null = null;
    let endIndex: number | null = null;

    if (candidate.quote) {
      const span = verifyQuote(originalText, candidate.quote);
      if (span) {
        quote = span.quote;
        startIndex = span.startIndex;
        endIndex = span.endIndex;
      }
    }

    seenTypes.add(`${candidate.riskType}:${candidate.linkedCategory ?? "none"}`);
    risks.push({
      id: createId(),
      riskType: candidate.riskType,
      severity: candidate.severity,
      title: candidate.title,
      whyItMatters: candidate.whyItMatters,
      linkedCategory: candidate.linkedCategory ?? null,
      quote,
      startIndex,
      endIndex,
    });
  }

  const byCategory = new Map<string, VerifiedPoint[]>();
  for (const point of points) {
    const arr = byCategory.get(point.category) ?? [];
    arr.push(point);
    byCategory.set(point.category, arr);
  }

  const hasConfirmed = (cat: string) =>
    (byCategory.get(cat) ?? []).some((p) => p.status === "Confirmed");
  const getPartialOrMissing = (cat: string) =>
    (byCategory.get(cat) ?? []).find((p) => p.status !== "Confirmed");

  // 1. Unrealistic / unanchored deadline risk
  const deadlinePartial = (byCategory.get("deadline") ?? []).find(
    (p) => p.status === "Partially Specified",
  );
  const deadlineMissing = !hasConfirmed("deadline") && !deadlinePartial;
  if (
    (deadlinePartial || deadlineMissing) &&
    !seenTypes.has("unrealistic_deadline:deadline")
  ) {
    risks.push({
      id: createId(),
      riskType: "unrealistic_deadline",
      severity: "High",
      title: deadlinePartial
        ? "Vague or urgency-driven timeline without a fixed launch date"
        : "No launch deadline or schedule specified",
      whyItMatters:
        "Without a calendar date and milestone buffer, expectations around speed ('ASAP' or 'quickly') easily clash with actual design, QA, and client review turnaround.",
      linkedCategory: "deadline",
      quote: deadlinePartial?.quote ?? null,
      startIndex: deadlinePartial?.startIndex ?? null,
      endIndex: deadlinePartial?.endIndex ?? null,
    });
  }

  // 2. Budget overrun risk
  const budgetConflict = conflicts.find((c) => c.category === "budget");
  const budgetPartial = (byCategory.get("budget") ?? []).find(
    (p) => p.status === "Partially Specified",
  );
  const budgetMissing = !hasConfirmed("budget") && !budgetPartial;
  if (
    (budgetConflict || budgetPartial || budgetMissing) &&
    !seenTypes.has("budget_overrun:budget")
  ) {
    risks.push({
      id: createId(),
      riskType: "budget_overrun",
      severity: budgetConflict || budgetMissing ? "High" : "Medium",
      title: budgetConflict
        ? "Conflicting budget statements create scope-pricing risk"
        : budgetPartial
          ? "Unconfirmed or approximate budget cap"
          : "No approved budget specified",
      whyItMatters:
        "Starting build work before locking a budget ceiling or pricing tier risks rework, unpaid extra rounds, or cutting core features mid-project.",
      linkedCategory: "budget",
      quote: budgetPartial?.quote ?? budgetConflict?.optionA.quote ?? null,
      startIndex:
        budgetPartial?.startIndex ?? budgetConflict?.optionA.startIndex ?? null,
      endIndex:
        budgetPartial?.endIndex ?? budgetConflict?.optionA.endIndex ?? null,
    });
  }

  // 3. Delayed client content risk
  const contentIssue = getPartialOrMissing("content_and_provider");
  if (
    !hasConfirmed("content_and_provider") &&
    contentIssue &&
    !seenTypes.has("delayed_client_content:content_and_provider")
  ) {
    risks.push({
      id: createId(),
      riskType: "delayed_client_content",
      severity: "Medium",
      title: "Content copy, photos, and brand assets have no confirmed owner or due date",
      whyItMatters:
        "Waiting on client-supplied copy or photography is one of the most common causes of missed launch dates and stalled handoffs.",
      linkedCategory: "content_and_provider",
      quote: contentIssue.quote,
      startIndex: contentIssue.startIndex,
      endIndex: contentIssue.endIndex,
    });
  }

  // 4. Unclear responsibilities risk
  const respIssue = getPartialOrMissing("responsibilities");
  if (
    !hasConfirmed("responsibilities") &&
    respIssue &&
    !seenTypes.has("unclear_responsibility:responsibilities")
  ) {
    risks.push({
      id: createId(),
      riskType: "unclear_responsibility",
      severity: "Medium",
      title: "Hosting, DNS, QA, and post-launch ownership are unassigned",
      whyItMatters:
        "Ambiguity over who configures DNS, hosting, or testing leads to launch-day blockers and unexpected support expectations.",
      linkedCategory: "responsibilities",
      quote: respIssue.quote,
      startIndex: respIssue.startIndex,
      endIndex: respIssue.endIndex,
    });
  }

  // 5. Technical & missing dependency risks
  const hasComplexFeatures = COMPLEX_TECHNICAL_KEYWORDS.test(originalText);
  const techMissingOrPartial = !hasConfirmed("technical_requirements");
  if (
    (hasComplexFeatures && techMissingOrPartial) &&
    !seenTypes.has("technical_risk:technical_requirements")
  ) {
    const match = COMPLEX_TECHNICAL_KEYWORDS.exec(originalText);
    risks.push({
      id: createId(),
      riskType: "technical_risk",
      severity: "High",
      title: "Interactive or integration features requested without technical specifications",
      whyItMatters:
        "Features like payments, bookings, portals, or third-party integrations require confirmed platform APIs, accounts, and security scope to estimate accurately.",
      linkedCategory: "technical_requirements",
      quote: match
        ? originalText.slice(match.index, match.index + match[0].length)
        : null,
      startIndex: match ? match.index : null,
      endIndex: match ? match.index + match[0].length : null,
    });
  }

  // 6. Missing acceptance criteria / dependencies
  if (
    !hasConfirmed("definition_of_done") &&
    !seenTypes.has("missing_dependency:definition_of_done")
  ) {
    risks.push({
      id: createId(),
      riskType: "missing_dependency",
      severity: "Medium",
      title: "No agreed acceptance criteria (Definition of Done)",
      whyItMatters:
        "Without explicit sign-off criteria, teams and clients can disagree on whether the project is complete at handoff.",
      linkedCategory: "definition_of_done",
      quote: null,
      startIndex: null,
      endIndex: null,
    });
  }

  return risks;
}

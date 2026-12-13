import { verifyQuote } from "@/lib/quote-verifier";
import type { BriefCategory, ModelCandidatePoint } from "@/lib/schemas";
import { findVagueTerms } from "@/lib/vague-words";

interface LabeledCueRule {
  category: BriefCategory;
  label: string;
  prefixes: string[];
}

const LABELED_CUE_RULES: readonly LabeledCueRule[] = [
  {
    category: "project_scope",
    label: "Project scope & goal",
    prefixes: ["project scope", "project goal", "objective", "objectives", "goal", "scope"],
  },
  {
    category: "pages",
    label: "Pages",
    prefixes: ["pages", "screens", "sitemap"],
  },
  {
    category: "features",
    label: "Features",
    prefixes: ["features", "functionality", "capabilities"],
  },
  {
    category: "deliverables",
    label: "Deliverables",
    prefixes: ["deliverables", "outputs"],
  },
  {
    category: "content_and_provider",
    label: "Content & provider",
    prefixes: ["content & provider", "content and provider", "content", "copy & photos", "copy"],
  },
  {
    category: "budget",
    label: "Budget",
    prefixes: ["budget", "cost", "pricing"],
  },
  {
    category: "deadline",
    label: "Deadline",
    prefixes: ["deadline", "launch date", "target date", "due date", "timeline"],
  },
  {
    category: "milestones",
    label: "Milestones",
    prefixes: ["milestones", "checkpoints", "phases"],
  },
  {
    category: "constraints",
    label: "Constraints",
    prefixes: ["constraints", "limitations"],
  },
  {
    category: "responsibilities",
    label: "Responsibilities",
    prefixes: ["responsibilities", "ownership", "roles"],
  },
  {
    category: "technical_requirements",
    label: "Technical requirements",
    prefixes: ["technical requirements", "technical", "tech stack", "stack", "hosting"],
  },
  {
    category: "design_preferences",
    label: "Design preferences",
    prefixes: ["design preferences", "design", "style", "branding"],
  },
  {
    category: "revisions",
    label: "Revisions",
    prefixes: ["revisions", "revision rounds", "feedback rounds"],
  },
  {
    category: "definition_of_done",
    label: "Definition of done",
    prefixes: ["definition of done", "acceptance criteria", "done", "dod", "sign-off", "signoff"],
  },
];

const UNCERTAIN_HINTS =
  /(?<![\p{L}\p{M}\p{N}_])(around|approx|approximately|roughly|tbd|maybe|possibly|ideally|jaldi|thoda|lagbhag|karib|shayad|baad mein|जल्दी|थोड़ा|लगभग|शायद|बाद में)(?![\p{L}\p{M}\p{N}_])/iu;

/**
 * Extracts explicit labeled lines (e.g. "- Budget: $5,000", "Deadline: Nov 15")
 * verbatim from `originalText`. Never invents information; every cue uses an exact quote.
 */
export function extractExplicitLabeledCues(
  originalText: string,
  alreadyCoveredCategories: Set<BriefCategory>,
): ModelCandidatePoint[] {
  const results: ModelCandidatePoint[] = [];
  const lines = originalText.split(/\r?\n/);

  for (const rawLine of lines) {
    const cleanedLine = rawLine.trim().replace(/^(?:[-*\u2022]|\d+[.)])\s+/, "");
    const colonIdx = cleanedLine.indexOf(":");
    if (colonIdx <= 0) {
      continue;
    }

    const prefix = cleanedLine.slice(0, colonIdx).trim().toLowerCase();
    const rawValue = cleanedLine.slice(colonIdx + 1).trim();
    if (!rawValue || rawValue.length < 2) {
      continue;
    }

    const matchedRule = LABELED_CUE_RULES.find((rule) =>
      rule.prefixes.includes(prefix),
    );
    if (!matchedRule || alreadyCoveredCategories.has(matchedRule.category)) {
      continue;
    }

    const span = verifyQuote(originalText, cleanedLine);
    if (!span) {
      continue;
    }

    const vague = findVagueTerms(rawValue);
    const hasUncertainHint = UNCERTAIN_HINTS.test(rawValue) || vague.length > 0;

    alreadyCoveredCategories.add(matchedRule.category);
    results.push({
      category: matchedRule.category,
      status: hasUncertainHint ? "Partially Specified" : "Confirmed",
      label: matchedRule.label,
      value: rawValue,
      quote: span.quote,
      reason: hasUncertainHint
        ? "Extracted from labeled client statement, but contains tentative or vague wording."
        : "Explicitly labeled and stated in the client request.",
      dependsOnVagueWord: hasUncertainHint,
    });
  }

  return results;
}

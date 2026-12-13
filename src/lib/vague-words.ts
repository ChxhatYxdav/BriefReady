import type { BriefCategory, VerifiedPoint } from "@/lib/schemas";

export interface VagueTermEntry {
  term: string;
  defaultCategory: BriefCategory;
  guidance: string;
}

/**
 * Single editable lexicon of vague terms flagged via whole-word matching.
 * Add or adjust terms here without touching verification logic.
 */
export const VAGUE_TERMS: readonly VagueTermEntry[] = [
  {
    term: "as soon as possible",
    defaultCategory: "deadline",
    guidance: "Relative urgency without a calendar date or milestone.",
  },
  {
    term: "ASAP",
    defaultCategory: "deadline",
    guidance: "Urgency label without a concrete launch date or deadline.",
  },
  {
    term: "quickly",
    defaultCategory: "deadline",
    guidance: "Relative timeframe that could mean days, weeks, or months.",
  },
  {
    term: "soon",
    defaultCategory: "deadline",
    guidance: "Unanchored timeframe without a specific target date.",
  },
  {
    term: "fast",
    defaultCategory: "deadline",
    guidance: "Ambiguous speed or timeline expectation without measurable targets.",
  },
  {
    term: "modern",
    defaultCategory: "design_preferences",
    guidance: "Subjective design direction that needs visual references or brand examples.",
  },
  {
    term: "simple",
    defaultCategory: "features",
    guidance: "Subjective scope/complexity word that hides exact page or feature counts.",
  },
  {
    term: "nice",
    defaultCategory: "design_preferences",
    guidance: "Subjective quality term without clear visual or functional criteria.",
  },
  {
    term: "clean",
    defaultCategory: "design_preferences",
    guidance: "Subjective aesthetic preference needing visual examples.",
  },
  {
    term: "user-friendly",
    defaultCategory: "design_preferences",
    guidance: "Broad usability goal without concrete workflows or accessibility criteria.",
  },
  {
    term: "intuitive",
    defaultCategory: "design_preferences",
    guidance: "Subjective UX preference without specific user flows.",
  },
  {
    term: "minimal",
    defaultCategory: "design_preferences",
    guidance: "Subjective layout/scope descriptor needing examples or boundaries.",
  },
  {
    term: "affordable",
    defaultCategory: "budget",
    guidance: "Relative cost word without an approved budget range or cap.",
  },
  {
    term: "cheap",
    defaultCategory: "budget",
    guidance: "Relative budget expectation without a numeric figure.",
  },
  {
    term: "scalable",
    defaultCategory: "technical_requirements",
    guidance: "Unbounded technical requirement without traffic or growth targets.",
  },
  {
    term: "etc",
    defaultCategory: "deliverables",
    guidance: "Open-ended list indicator leaving exact deliverables undefined.",
  },
  {
    term: "maybe",
    defaultCategory: "features",
    guidance: "Tentative scope item not confirmed for initial launch.",
  },
  {
    term: "later",
    defaultCategory: "features",
    guidance: "Deferred or phased scope needing clear Phase 1 vs Phase 2 boundaries.",
  },
  {
    term: "eventually",
    defaultCategory: "features",
    guidance: "Unscheduled future work needing scope confirmation.",
  },
  // Hinglish (Roman script) vague terms
  {
    term: "jaldi",
    defaultCategory: "deadline",
    guidance: "Relative Hinglish urgency ('jaldi') without a specific launch date.",
  },
  {
    term: "fatafat",
    defaultCategory: "deadline",
    guidance: "Informal Hinglish urgency ('fatafat') without a calendar deadline.",
  },
  {
    term: "thoda",
    defaultCategory: "project_scope",
    guidance: "Unbounded Hinglish qualifier ('thoda') needing exact scope or criteria.",
  },
  {
    term: "lagbhag",
    defaultCategory: "budget",
    guidance: "Approximate Hinglish qualifier ('lagbhag') needing a fixed cap or range.",
  },
  {
    term: "karib",
    defaultCategory: "budget",
    guidance: "Approximate Hinglish qualifier ('karib') needing exact figures.",
  },
  {
    term: "shayad",
    defaultCategory: "features",
    guidance: "Tentative Hinglish qualifier ('shayad / maybe') not confirmed for launch.",
  },
  {
    term: "baad mein",
    defaultCategory: "features",
    guidance: "Deferred Hinglish scope ('baad mein / later') needing phase boundaries.",
  },
  {
    term: "aasan",
    defaultCategory: "design_preferences",
    guidance: "Subjective UX qualifier ('aasan / easy') needing concrete workflows.",
  },
  {
    term: "badhiya",
    defaultCategory: "design_preferences",
    guidance: "Subjective Hinglish quality word ('badhiya') needing reference examples.",
  },
  {
    term: "wagerah",
    defaultCategory: "deliverables",
    guidance: "Open-ended Hinglish list indicator ('wagerah / etc.') leaving deliverables undefined.",
  },
  {
    term: "vagairah",
    defaultCategory: "deliverables",
    guidance: "Open-ended Hinglish list indicator ('vagairah / etc.') leaving deliverables undefined.",
  },
  // Hinglish / Hindi (Devanagari script) vague terms
  {
    term: "जल्दी",
    defaultCategory: "deadline",
    guidance: "Relative urgency ('जल्दी' / jaldi) without a target calendar date.",
  },
  {
    term: "फटाफट",
    defaultCategory: "deadline",
    guidance: "Informal urgency ('फटाफट' / fatafat) without a concrete timeline.",
  },
  {
    term: "थोड़ा",
    defaultCategory: "project_scope",
    guidance: "Unbounded qualifier ('थोड़ा' / thoda) needing specific scope or criteria.",
  },
  {
    term: "लगभग",
    defaultCategory: "budget",
    guidance: "Approximate qualifier ('लगभग' / lagbhag) without a fixed budget range.",
  },
  {
    term: "शायद",
    defaultCategory: "features",
    guidance: "Tentative qualifier ('शायद' / shayad) not confirmed for launch.",
  },
  {
    term: "बाद में",
    defaultCategory: "features",
    guidance: "Deferred scope ('बाद में' / baad mein) needing Phase 1 vs Phase 2 confirmation.",
  },
  {
    term: "आसान",
    defaultCategory: "design_preferences",
    guidance: "Subjective UX term ('आसान' / easy) needing concrete user flows.",
  },
  {
    term: "बढ़िया",
    defaultCategory: "design_preferences",
    guidance: "Subjective quality term ('बढ़िया' / great) needing visual references.",
  },
  {
    term: "वगैरह",
    defaultCategory: "deliverables",
    guidance: "Open-ended list indicator ('वगैरह' / etc.) leaving exact deliverables undefined.",
  },
] as const;

export interface VagueTermMatch {
  term: string;
  matchedText: string;
  startIndex: number;
  endIndex: number;
  defaultCategory: BriefCategory;
  guidance: string;
}

const ENTRY_BY_LOWER_TERM = new Map(
  VAGUE_TERMS.map((entry) => [entry.term.toLowerCase(), entry]),
);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// JavaScript `\b` treats all non-ASCII (including Devanagari letters and combining matras)
// as `\W`, so Devanagari terms fail with `\b`. Use Unicode letter/mark/digit boundaries instead.
const UNICODE_WORD_BOUNDARY_BEFORE = "(?<![\\p{L}\\p{M}\\p{N}_])";
const UNICODE_WORD_BOUNDARY_AFTER = "(?![\\p{L}\\p{M}\\p{N}_])";

function buildWholeWordRegex(): RegExp {
  const sortedTerms = [...VAGUE_TERMS]
    .sort((a, b) => b.term.length - a.term.length)
    .map((entry) => escapeRegex(entry.term));
  return new RegExp(
    `${UNICODE_WORD_BOUNDARY_BEFORE}(${sortedTerms.join("|")})${UNICODE_WORD_BOUNDARY_AFTER}`,
    "giu",
  );
}

/** Finds all whole-word occurrences of configured vague terms in `text`. */
export function findVagueTerms(text: string): VagueTermMatch[] {
  if (!text) {
    return [];
  }

  const regex = buildWholeWordRegex();
  const matches: VagueTermMatch[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    const matchedText = match[0];
    const entry = ENTRY_BY_LOWER_TERM.get(matchedText.toLowerCase());
    if (!entry) {
      continue;
    }

    matches.push({
      term: entry.term,
      matchedText,
      startIndex: match.index,
      endIndex: match.index + matchedText.length,
      defaultCategory: entry.defaultCategory,
      guidance: entry.guidance,
    });
  }

  return matches;
}

const FILLER_WORDS = new Set([
  "a",
  "an",
  "the",
  "very",
  "really",
  "quite",
  "pretty",
  "just",
  "built",
  "build",
  "make",
  "create",
  "need",
  "needs",
  "want",
  "wants",
  "launch",
  "deliver",
  "do",
  "be",
  "to",
  "and",
  "or",
  "for",
  "with",
  "it",
  "site",
  "website",
  "page",
  "look",
  "design",
  // Roman & Devanagari Hinglish filler words
  "ek",
  "hai",
  "hain",
  "ho",
  "hona",
  "honi",
  "chahiye",
  "karna",
  "karo",
  "aur",
  "ke",
  "liye",
  "ka",
  "ki",
  "ko",
  "mein",
  "par",
  "se",
  "bhi",
  "एक",
  "है",
  "हैं",
  "हो",
  "होना",
  "होनी",
  "चाहिए",
  "करना",
  "करो",
  "और",
  "के",
  "लिए",
  "का",
  "की",
  "को",
  "में",
  "पर",
  "से",
  "भी",
  "वेबसाइट",
  "साइट",
  "पेज",
  "डिज़ाइन",
]);

/**
 * Determines whether a point's core meaning depends on the vague word itself
 * (e.g. "launch ASAP" or "modern website") versus a concrete requirement with a
 * vague modifier (e.g. "a simple contact form" -> "Contact form").
 */
export function doesMeaningDependOnVagueWord(
  point: {
    label: string;
    value: string;
    quote: string;
    dependsOnVagueWord?: boolean;
  },
  vagueMatchesInQuote: VagueTermMatch[],
): boolean {
  if (vagueMatchesInQuote.length === 0) {
    return false;
  }

  if (point.dependsOnVagueWord) {
    return true;
  }

  const valueMatches = findVagueTerms(point.value);
  const labelMatches = findVagueTerms(point.label);
  if (valueMatches.length > 0 || labelMatches.length > 0) {
    return true;
  }

  let remaining = point.quote;
  for (const m of vagueMatchesInQuote) {
    remaining = remaining.replace(
      new RegExp(
        `${UNICODE_WORD_BOUNDARY_BEFORE}${escapeRegex(m.matchedText)}${UNICODE_WORD_BOUNDARY_AFTER}`,
        "giu",
      ),
      " ",
    );
  }

  const concreteTokens = remaining
    .toLowerCase()
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter((token) => token.length > 0 && !FILLER_WORDS.has(token));

  return concreteTokens.length === 0;
}

function spansOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Scans `originalText` for whole-word vague terms not already covered by a
 * `Partially Specified` point, emitting separate `Partially Specified` points
 * with exact original character offsets.
 */
export function createSeparatePartiallySpecifiedVaguePoints(
  originalText: string,
  existingPoints: VerifiedPoint[],
  createId: () => string,
): VerifiedPoint[] {
  const allMatches = findVagueTerms(originalText);
  const partialSpans = existingPoints
    .filter(
      (p) =>
        p.status === "Partially Specified" &&
        p.startIndex !== null &&
        p.endIndex !== null,
    )
    .map((p) => ({ start: p.startIndex as number, end: p.endIndex as number }));

  const extraPoints: VerifiedPoint[] = [];

  for (const match of allMatches) {
    const alreadyCovered = partialSpans.some((span) =>
      spansOverlap(match.startIndex, match.endIndex, span.start, span.end),
    );
    if (alreadyCovered) {
      continue;
    }

    partialSpans.push({ start: match.startIndex, end: match.endIndex });
    extraPoints.push({
      id: createId(),
      category: match.defaultCategory,
      status: "Partially Specified",
      label: `Vague wording: "${match.matchedText}"`,
      value: `Clarify "${match.matchedText}"`,
      quote: originalText.slice(match.startIndex, match.endIndex),
      startIndex: match.startIndex,
      endIndex: match.endIndex,
      reason: match.guidance,
      origin: "vague_flag",
      flaggedVagueTerms: [match.matchedText],
    });
  }

  return extraPoints;
}

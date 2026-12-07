export interface VerifiedQuoteSpan {
  quote: string;
  startIndex: number;
  endIndex: number;
}

interface NormalizedDocument {
  normalizedText: string;
  /** Maps each character index in normalizedText back to its index in originalText. */
  indexMap: number[];
}

function normalizeChar(ch: string): string {
  if (ch === "\u2018" || ch === "\u2019" || ch === "\u201A" || ch === "\u201B") {
    return "'";
  }
  if (ch === "\u201C" || ch === "\u201D" || ch === "\u201E" || ch === "\u201F") {
    return '"';
  }
  if (ch === "\u2013" || ch === "\u2014" || ch === "\u2212") {
    return "-";
  }
  return ch.toLowerCase();
}

function buildNormalizedDocument(text: string): NormalizedDocument {
  const normalizedChars: string[] = [];
  const indexMap: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (normalizedChars.length > 0 && !inWhitespace) {
        normalizedChars.push(" ");
        indexMap.push(i);
        inWhitespace = true;
      }
      continue;
    }

    inWhitespace = false;
    normalizedChars.push(normalizeChar(ch));
    indexMap.push(i);
  }

  if (normalizedChars.length > 0 && normalizedChars[normalizedChars.length - 1] === " ") {
    normalizedChars.pop();
    indexMap.pop();
  }

  return {
    normalizedText: normalizedChars.join(""),
    indexMap,
  };
}

function cleanCandidateVariants(candidateQuote: string): string[] {
  const trimmed = candidateQuote.trim();
  if (!trimmed) {
    return [];
  }

  const variants: string[] = [trimmed];

  // Strip wrapping quotes that LLMs occasionally add around a verbatim excerpt.
  const unwrapped = trimmed.replace(/^["'\u201C\u2018]+|["'\u201D\u2019]+$/g, "").trim();
  if (unwrapped && unwrapped !== trimmed) {
    variants.push(unwrapped);
  }

  // Strip leading bullet markers (e.g. "- ", "* ", "• ") if omitted/added by LLM.
  const withoutBullet = unwrapped.replace(/^(?:[-*\u2022]|\d+[.)])\s+/, "").trim();
  if (withoutBullet && withoutBullet !== unwrapped) {
    variants.push(withoutBullet);
  }

  // If the LLM joined fragments with "..." or "…", check each substantial verbatim clause (>= 8 chars).
  if (/(\.\.\.|\u2026)/.test(withoutBullet)) {
    const parts = withoutBullet
      .split(/\s*(?:\.\.\.|\u2026)\s*/)
      .map((p) => p.trim())
      .filter((p) => p.length >= 8);
    variants.push(...parts);
  }

  return variants;
}

/**
 * Verifies that a candidate quote exists in `originalText` while ignoring differences in
 * whitespace runs, letter case, curly/straight quote marks, and dash variants.
 * Always computes character offsets in code and returns the exact original substring.
 */
export function verifyQuote(
  originalText: string,
  candidateQuote: string,
): VerifiedQuoteSpan | null {
  if (!originalText || !candidateQuote) {
    return null;
  }

  const haystack = buildNormalizedDocument(originalText);
  if (!haystack.normalizedText) {
    return null;
  }

  for (const variant of cleanCandidateVariants(candidateQuote)) {
    const needle = buildNormalizedDocument(variant).normalizedText;
    if (!needle) {
      continue;
    }

    const matchStart = haystack.normalizedText.indexOf(needle);
    if (matchStart === -1) {
      continue;
    }

    const matchLast = matchStart + needle.length - 1;
    const startIndex = haystack.indexMap[matchStart];
    const endIndex = haystack.indexMap[matchLast] + 1;

    return {
      quote: originalText.slice(startIndex, endIndex),
      startIndex,
      endIndex,
    };
  }

  return null;
}

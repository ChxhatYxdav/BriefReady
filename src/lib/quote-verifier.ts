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

function normalizeNeedle(quote: string): string {
  return buildNormalizedDocument(quote).normalizedText;
}

/**
 * Verifies that a candidate quote exists in `originalText` while ignoring differences in
 * whitespace runs, letter case, and curly/straight quote marks.
 * Always computes character offsets in code and returns the exact original substring.
 */
export function verifyQuote(
  originalText: string,
  candidateQuote: string,
): VerifiedQuoteSpan | null {
  if (!originalText || !candidateQuote) {
    return null;
  }

  const needle = normalizeNeedle(candidateQuote);
  if (!needle) {
    return null;
  }

  const haystack = buildNormalizedDocument(originalText);
  if (!haystack.normalizedText) {
    return null;
  }

  const matchStart = haystack.normalizedText.indexOf(needle);
  if (matchStart === -1) {
    return null;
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

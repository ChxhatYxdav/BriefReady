import { verifyQuote } from "@/lib/quote-verifier";
import type { ConflictItem, VerifiedPoint } from "@/lib/schemas";

/**
 * Deterministic backup contradiction detector when the LLM misses obvious clashes
 * (for example, two different dollar budget figures or "1-page" vs multi-page requests).
 * Every detected conflict quote is verified verbatim against `originalText`.
 */
export function detectDeterministicConflicts(
  originalText: string,
  existingConflicts: ConflictItem[],
  points: VerifiedPoint[],
  createId: () => string,
): ConflictItem[] {
  const conflicts = [...existingConflicts];
  const coveredCategories = new Set(conflicts.map((c) => c.category));

  // 1. Check budget contradictions: two distinct currency amounts in budget points or text.
  if (!coveredCategories.has("budget")) {
    const budgetAmounts = Array.from(
      originalText.matchAll(/(?:[$₹]|Rs\.?\s?)\s?\d[\d,]*(?:\.\d+)?k?(?![\p{L}\p{M}\p{N}_])/giu),
    ).map((m) => ({
      text: m[0],
      start: m.index ?? 0,
      end: (m.index ?? 0) + m[0].length,
    }));

    const distinctAmounts: typeof budgetAmounts = [];
    for (const amt of budgetAmounts) {
      if (
        !distinctAmounts.some(
          (d) => d.text.toLowerCase() === amt.text.toLowerCase(),
        )
      ) {
        distinctAmounts.push(amt);
      }
    }

    if (distinctAmounts.length >= 2) {
      const a = distinctAmounts[0];
      const b = distinctAmounts[1];
      conflicts.push({
        id: createId(),
        category: "budget",
        description: `Two different budget figures appear in the request (${a.text} vs ${b.text}).`,
        optionA: {
          label: a.text,
          quote: a.text,
          startIndex: a.start,
          endIndex: a.end,
        },
        optionB: {
          label: b.text,
          quote: b.text,
          startIndex: b.start,
          endIndex: b.end,
        },
        resolution: "unresolved",
        resolvedValue: null,
      });
      coveredCategories.add("budget");
    }
  }

  // 2. Check page scope contradictions: "1-page" / "single-page" vs multi-page list / N pages.
  if (!coveredCategories.has("pages")) {
    const singlePageMatch =
      /\b(1-page|one-page|single-page|single page|1 page)\b[^.\n]*/i.exec(
        originalText,
      );
    const multiPageMatch =
      /\b([2-9]\d*-page|[2-9]\d* separate pages|five separate pages|multiple pages)\b[^.\n]*/i.exec(
        originalText,
      );

    if (singlePageMatch && multiPageMatch) {
      const spanA = verifyQuote(originalText, singlePageMatch[0]);
      const spanB = verifyQuote(originalText, multiPageMatch[0]);
      if (spanA && spanB) {
        conflicts.push({
          id: createId(),
          category: "pages",
          description:
            "The request mentions both a single-page site and multiple separate pages.",
          optionA: {
            label: spanA.quote,
            quote: spanA.quote,
            startIndex: spanA.startIndex,
            endIndex: spanA.endIndex,
          },
          optionB: {
            label: spanB.quote,
            quote: spanB.quote,
            startIndex: spanB.startIndex,
            endIndex: spanB.endIndex,
          },
          resolution: "unresolved",
          resolvedValue: null,
        });
        coveredCategories.add("pages");
      }
    }
  }

  // 3. Check if two confirmed/partial points in deadline explicitly state different dates/months vs "no rush".
  if (!coveredCategories.has("deadline")) {
    const deadlinePoints = points.filter(
      (p) =>
        p.category === "deadline" &&
        p.quote &&
        p.startIndex !== null &&
        p.endIndex !== null,
    );
    if (deadlinePoints.length >= 2) {
      const first = deadlinePoints[0];
      const second = deadlinePoints.find(
        (p) =>
          p.quote &&
          first.quote &&
          p.quote.toLowerCase() !== first.quote.toLowerCase() &&
          (/\bno rush\b|\bnext year\b|\bnext spring\b/i.test(p.quote) !==
            /\bno rush\b|\bnext year\b|\bnext spring\b/i.test(first.quote) ||
            (/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(
              p.quote,
            ) &&
              /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b/i.test(
                first.quote,
              ) &&
              p.value !== first.value)),
      );
      if (
        second &&
        first.quote &&
        second.quote &&
        first.startIndex !== null &&
        first.endIndex !== null &&
        second.startIndex !== null &&
        second.endIndex !== null
      ) {
        conflicts.push({
          id: createId(),
          category: "deadline",
          description: "Conflicting timeline or deadline expectations stated.",
          optionA: {
            label: first.value ?? first.label,
            quote: first.quote,
            startIndex: first.startIndex,
            endIndex: first.endIndex,
          },
          optionB: {
            label: second.value ?? second.label,
            quote: second.quote,
            startIndex: second.startIndex,
            endIndex: second.endIndex,
          },
          resolution: "unresolved",
          resolvedValue: null,
        });
      }
    }
  }

  return conflicts;
}

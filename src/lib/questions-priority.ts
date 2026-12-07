import {
  BRIEF_CATEGORIES,
  type BriefCategory,
  type ClientQuestion,
  type ConflictItem,
  type ModelQuestionCandidate,
  type VerifiedPoint,
} from "@/lib/schemas";

/**
 * Sorts client questions in priority order:
 * 1. Scope & deliverables
 * 2. Deadline & budget
 * 3. Content & responsibilities
 * 4. Design
 */
export function sortQuestionsByPriority(
  questions: ClientQuestion[],
): ClientQuestion[] {
  return [...questions].sort((a, b) => {
    if (a.resolved !== b.resolved) {
      return a.resolved ? 1 : -1;
    }
    if (a.priorityRank !== b.priorityRank) {
      return a.priorityRank - b.priorityRank;
    }
    return 0;
  });
}

function buildQuestionFromPoint(point: VerifiedPoint): {
  category: BriefCategory;
  text: string;
  reasonLabel: string;
} {
  const meta = BRIEF_CATEGORIES[point.category];

  if (point.status === "Missing") {
    return {
      category: point.category,
      text: meta.defaultMissingQuestion,
      reasonLabel: `Missing ${meta.label.toLowerCase()}`,
    };
  }

  const quoted = point.quote ? `'${point.quote}'` : point.label;
  return {
    category: point.category,
    text: `Could you clarify what you mean by ${quoted} (${meta.label.toLowerCase()})?`,
    reasonLabel:
      point.flaggedVagueTerms.length > 0
        ? `Clarifies '${point.flaggedVagueTerms[0]}'`
        : `Clarifies ${meta.label.toLowerCase()}`,
  };
}

/**
 * Generates prioritized questions ONLY for genuinely Missing, Partially Specified,
 * or Conflicting categories. Never asks for categories already Confirmed without ambiguity.
 */
export function buildPrioritizedQuestions(
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  modelQuestions: ModelQuestionCandidate[],
  createId: () => string,
  maxQuestions = 14,
): ClientQuestion[] {
  const questions: ClientQuestion[] = [];
  const coveredCategories = new Set<BriefCategory>();

  // 1. Always generate a question for every verified conflict.
  for (const conflict of conflicts) {
    const meta = BRIEF_CATEGORIES[conflict.category];
    coveredCategories.add(conflict.category);
    questions.push({
      id: createId(),
      category: conflict.category,
      priority: meta.priorityLabel,
      priorityRank: meta.priorityRank,
      text: `You mentioned "${conflict.optionA.quote}" and also "${conflict.optionB.quote}". Which one should we follow?`,
      reasonLabel: "Resolves contradiction",
      origin: "generated",
      linkedConflictId: conflict.id,
      resolved: false,
      clientAnswer: null,
      answeredAt: null,
    });
  }

  // Only categories that actually have Partially Specified or Missing items need questions.
  const needsClarificationCategories = new Set(
    points
      .filter(
        (p) => p.status === "Partially Specified" || p.status === "Missing",
      )
      .map((p) => p.category),
  );

  // 2. Include model questions only if that category actually needs clarification.
  for (const mq of modelQuestions) {
    if (!needsClarificationCategories.has(mq.category)) {
      continue;
    }
    if (coveredCategories.has(mq.category)) {
      continue;
    }
    const meta = BRIEF_CATEGORIES[mq.category];
    coveredCategories.add(mq.category);
    questions.push({
      id: createId(),
      category: mq.category,
      priority: meta.priorityLabel,
      priorityRank: meta.priorityRank,
      text: mq.question,
      reasonLabel: mq.reasonLabel,
      origin: "generated",
      linkedConflictId: null,
      resolved: false,
      clientAnswer: null,
      answeredAt: null,
    });
  }

  // 3. Ensure every remaining Partially Specified or Missing category gets a crisp question.
  const unresolvedPointsSorted = [...points]
    .filter(
      (p) => p.status === "Partially Specified" || p.status === "Missing",
    )
    .sort((a, b) => {
      // Ask about Partially Specified items before generic Missing ones within same rank.
      const rankDiff =
        BRIEF_CATEGORIES[a.category].priorityRank -
        BRIEF_CATEGORIES[b.category].priorityRank;
      if (rankDiff !== 0) {
        return rankDiff;
      }
      if (a.status !== b.status) {
        return a.status === "Partially Specified" ? -1 : 1;
      }
      return 0;
    });

  for (const point of unresolvedPointsSorted) {
    if (coveredCategories.has(point.category)) {
      continue;
    }
    const meta = BRIEF_CATEGORIES[point.category];
    const generated = buildQuestionFromPoint(point);
    coveredCategories.add(point.category);
    questions.push({
      id: createId(),
      category: point.category,
      priority: meta.priorityLabel,
      priorityRank: meta.priorityRank,
      text: generated.text,
      reasonLabel: generated.reasonLabel,
      origin: "generated",
      linkedConflictId: null,
      resolved: false,
      clientAnswer: null,
      answeredAt: null,
    });
  }

  return sortQuestionsByPriority(questions).slice(0, maxQuestions);
}

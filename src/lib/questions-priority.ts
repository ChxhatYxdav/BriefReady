import {
  BRIEF_CATEGORIES,
  type BriefCategory,
  type ClientQuestion,
  type ConflictItem,
  type ModelQuestionCandidate,
  type VerifiedPoint,
} from "@/lib/schemas";

/**
 * Sorts client questions in the required priority order:
 * 1. Scope & deliverables
 * 2. Deadline & budget
 * 3. Content & responsibilities
 * 4. Design
 */
export function sortQuestionsByPriority(
  questions: ClientQuestion[],
): ClientQuestion[] {
  return [...questions].sort((a, b) => {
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
 * Combines model-suggested questions with deterministic questions for conflicts,
 * unclear wording, and missing categories, then orders by priority.
 */
export function buildPrioritizedQuestions(
  points: VerifiedPoint[],
  conflicts: ConflictItem[],
  modelQuestions: ModelQuestionCandidate[],
  createId: () => string,
  maxQuestions = 10,
): ClientQuestion[] {
  const questions: ClientQuestion[] = [];
  const coveredCategories = new Set<BriefCategory>();

  // 1. Always generate a question for every verified conflict so unresolved clashes get clarified.
  for (const conflict of conflicts) {
    const meta = BRIEF_CATEGORIES[conflict.category];
    coveredCategories.add(conflict.category);
    questions.push({
      id: createId(),
      category: conflict.category,
      priority: meta.priorityLabel,
      priorityRank: meta.priorityRank,
      text: `You mentioned "${conflict.optionA.quote}" and also "${conflict.optionB.quote}". Which should we follow?`,
      reasonLabel: "Resolves conflict",
      origin: "generated",
      linkedConflictId: conflict.id,
      clientAnswer: null,
      answeredAt: null,
    });
  }

  // 2. Include model questions for categories that actually have Unclear or Missing points.
  const unresolvedCategories = new Set(
    points
      .filter((p) => p.status === "Unclear" || p.status === "Missing")
      .map((p) => p.category),
  );

  for (const mq of modelQuestions) {
    if (!unresolvedCategories.has(mq.category)) {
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
      clientAnswer: null,
      answeredAt: null,
    });
  }

  // 3. Ensure every Unclear or Missing category without a question yet gets a crisp deterministic one.
  const unresolvedPointsSorted = [...points]
    .filter((p) => p.status === "Unclear" || p.status === "Missing")
    .sort(
      (a, b) =>
        BRIEF_CATEGORIES[a.category].priorityRank -
        BRIEF_CATEGORIES[b.category].priorityRank,
    );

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
      clientAnswer: null,
      answeredAt: null,
    });
  }

  return sortQuestionsByPriority(questions).slice(0, maxQuestions);
}

import { z } from "zod";

export const MAX_REQUEST_CHARS = 5000;
export const TO_BE_CONFIRMED = "To be confirmed";

export const CATEGORY_KEYS = [
  "project_goal",
  "deliverables",
  "pages",
  "features",
  "content_and_provider",
  "design_preferences",
  "constraints",
  "budget",
  "deadline",
  "responsibilities",
  "definition_of_done",
] as const;

export type BriefCategory = (typeof CATEGORY_KEYS)[number];

export const BriefCategorySchema = z.enum(CATEGORY_KEYS);

export interface CategoryMeta {
  key: BriefCategory;
  label: string;
  briefFieldLabel: string;
  priorityRank: 1 | 2 | 3 | 4;
  priorityLabel: "High" | "Medium" | "Low";
  defaultMissingQuestion: string;
}

/**
 * Fixed 11 categories extracted and tracked across Review, Brief, and Questions.
 * Priority rank enforces question ordering:
 * 1 = Scope & deliverables, 2 = Deadline & budget, 3 = Content & responsibilities, 4 = Design.
 */
export const BRIEF_CATEGORIES: Record<BriefCategory, CategoryMeta> = {
  project_goal: {
    key: "project_goal",
    label: "Project goal",
    briefFieldLabel: "Project Goal",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "What is the primary goal or business outcome for this project?",
  },
  deliverables: {
    key: "deliverables",
    label: "Deliverables",
    briefFieldLabel: "Confirmed Deliverables",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "Which exact deliverables do you expect at handoff?",
  },
  pages: {
    key: "pages",
    label: "Pages",
    briefFieldLabel: "Confirmed Pages",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "How many pages or screens are needed, and what should each include?",
  },
  features: {
    key: "features",
    label: "Features",
    briefFieldLabel: "Confirmed Features",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "Which features are required for launch versus optional for later?",
  },
  constraints: {
    key: "constraints",
    label: "Constraints",
    briefFieldLabel: "Constraints",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "Are there technical, platform, or compliance constraints we must follow?",
  },
  definition_of_done: {
    key: "definition_of_done",
    label: "Definition of done",
    briefFieldLabel: "Definition of Done",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion: "What criteria will confirm the project is finished and ready for sign-off?",
  },
  deadline: {
    key: "deadline",
    label: "Deadline",
    briefFieldLabel: "Timeline & Deadline",
    priorityRank: 2,
    priorityLabel: "High",
    defaultMissingQuestion: "What is your target launch date or hard deadline?",
  },
  budget: {
    key: "budget",
    label: "Budget",
    briefFieldLabel: "Budget",
    priorityRank: 2,
    priorityLabel: "High",
    defaultMissingQuestion: "What budget range or cap has been approved for this work?",
  },
  content_and_provider: {
    key: "content_and_provider",
    label: "Content & who provides it",
    briefFieldLabel: "Content & Provider",
    priorityRank: 3,
    priorityLabel: "Medium",
    defaultMissingQuestion: "Who will provide the final text copy, images, and brand assets, and when?",
  },
  responsibilities: {
    key: "responsibilities",
    label: "Responsibilities",
    briefFieldLabel: "Responsibilities",
    priorityRank: 3,
    priorityLabel: "Medium",
    defaultMissingQuestion: "Who owns hosting, domain setup, testing, and ongoing maintenance?",
  },
  design_preferences: {
    key: "design_preferences",
    label: "Design preferences",
    briefFieldLabel: "Design Preferences",
    priorityRank: 4,
    priorityLabel: "Low",
    defaultMissingQuestion: "Can you share brand guidelines or 2-3 reference sites you like?",
  },
};

export const PointStatusSchema = z.enum(["Confirmed", "Unclear", "Missing"]);
export type PointStatus = z.infer<typeof PointStatusSchema>;

export const PointOriginSchema = z.enum([
  "client_quote",
  "vague_flag",
  "missing_check",
  "edited_by_you",
  "client_clarification",
]);
export type PointOrigin = z.infer<typeof PointOriginSchema>;

export const BriefFieldOriginSchema = z.enum([
  "client_quote",
  "to_be_confirmed",
  "edited_by_you",
  "client_clarification",
  "chosen_by_you",
]);
export type BriefFieldOrigin = z.infer<typeof BriefFieldOriginSchema>;

export const ChecklistOriginSchema = z.enum([
  "client_quote",
  "added_by_you",
  "edited_by_you",
  "client_clarification",
]);
export type ChecklistOrigin = z.infer<typeof ChecklistOriginSchema>;

export const QuestionOriginSchema = z.enum([
  "generated",
  "added_by_you",
  "edited_by_you",
]);
export type QuestionOrigin = z.infer<typeof QuestionOriginSchema>;

export const QuestionPrioritySchema = z.enum(["High", "Medium", "Low"]);
export type QuestionPriority = z.infer<typeof QuestionPrioritySchema>;

export const ORIGIN_LABELS = {
  client_quote: "Client quote",
  vague_flag: "Vague wording",
  missing_check: "Not mentioned",
  to_be_confirmed: TO_BE_CONFIRMED,
  edited_by_you: "Edited by you",
  added_by_you: "Added by you",
  client_clarification: "Client clarification",
  chosen_by_you: "Chosen by you, confirm with client",
  generated: "Suggested question",
} as const;

/** API request validation for POST /api/analyze. */
export const AnalyzeRequestInputSchema = z.object({
  requestText: z
    .string()
    .trim()
    .min(1, "Please paste a project request before analysing.")
    .max(
      MAX_REQUEST_CHARS,
      `Project request must be ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
    ),
});
export type AnalyzeRequestInput = z.infer<typeof AnalyzeRequestInputSchema>;

/** Candidate point returned by the LLM before deterministic quote verification. */
export const ModelCandidatePointSchema = z.object({
  category: BriefCategorySchema,
  status: z.enum(["Confirmed", "Unclear"]),
  label: z.string().trim().min(1).max(120),
  value: z.string().trim().min(1).max(400),
  quote: z.string().trim().min(1).max(600),
  reason: z.string().trim().min(1).max(400),
  dependsOnVagueWord: z.boolean().optional().default(false),
});
export type ModelCandidatePoint = z.infer<typeof ModelCandidatePointSchema>;

export const ModelConflictCandidateSchema = z.object({
  category: BriefCategorySchema,
  description: z.string().trim().min(1).max(300),
  optionA: z.object({
    label: z.string().trim().min(1).max(200),
    quote: z.string().trim().min(1).max(600),
  }),
  optionB: z.object({
    label: z.string().trim().min(1).max(200),
    quote: z.string().trim().min(1).max(600),
  }),
});
export type ModelConflictCandidate = z.infer<typeof ModelConflictCandidateSchema>;

export const ModelQuestionCandidateSchema = z.object({
  category: BriefCategorySchema,
  question: z.string().trim().min(1).max(300),
  reasonLabel: z.string().trim().min(1).max(120),
});
export type ModelQuestionCandidate = z.infer<typeof ModelQuestionCandidateSchema>;

/** Strict JSON schema expected from the OpenAI-compatible model endpoint. */
export const ModelAnalysisOutputSchema = z.object({
  points: z.array(ModelCandidatePointSchema).max(40),
  conflicts: z.array(ModelConflictCandidateSchema).max(10).optional().default([]),
  questions: z.array(ModelQuestionCandidateSchema).max(20).optional().default([]),
});
export type ModelAnalysisOutput = z.infer<typeof ModelAnalysisOutputSchema>;

/** Verified point stored in app state after code-level quote, vague-word, and missing checks. */
export const VerifiedPointSchema = z
  .object({
    id: z.string().min(1),
    category: BriefCategorySchema,
    status: PointStatusSchema,
    label: z.string().trim().min(1).max(160),
    value: z.string().trim().min(1).max(500).nullable(),
    quote: z.string().trim().min(1).max(600).nullable(),
    startIndex: z.number().int().nonnegative().nullable(),
    endIndex: z.number().int().nonnegative().nullable(),
    reason: z.string().trim().min(1).max(500),
    origin: PointOriginSchema,
    flaggedVagueTerms: z.array(z.string()).default([]),
  })
  .superRefine((point, ctx) => {
    if (point.status === "Missing") {
      if (point.quote !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Missing points must not carry a quote.",
          path: ["quote"],
        });
      }
      if (point.value !== null) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Missing points must not carry a value.",
          path: ["value"],
        });
      }
    }

    if (
      point.origin === "edited_by_you" ||
      point.origin === "client_clarification"
    ) {
      if (
        point.quote !== null ||
        point.startIndex !== null ||
        point.endIndex !== null
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "User-edited or client-clarification points must never carry an original quote.",
          path: ["quote"],
        });
      }
    }

    if (
      (point.origin === "client_quote" || point.origin === "vague_flag") &&
      !point.quote
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Quote-backed points must include the verified quote text.",
        path: ["quote"],
      });
    }
  });
export type VerifiedPoint = z.infer<typeof VerifiedPointSchema>;

export const ConflictQuoteSchema = z.object({
  label: z.string().trim().min(1),
  quote: z.string().trim().min(1),
  startIndex: z.number().int().nonnegative(),
  endIndex: z.number().int().nonnegative(),
});
export type ConflictQuote = z.infer<typeof ConflictQuoteSchema>;

export const ConflictResolutionSchema = z.enum([
  "unresolved",
  "chose_a",
  "chose_b",
  "client_clarification",
]);
export type ConflictResolution = z.infer<typeof ConflictResolutionSchema>;

export const ConflictItemSchema = z.object({
  id: z.string().min(1),
  category: BriefCategorySchema,
  description: z.string().trim().min(1),
  optionA: ConflictQuoteSchema,
  optionB: ConflictQuoteSchema,
  resolution: ConflictResolutionSchema.default("unresolved"),
  resolvedValue: z.string().trim().min(1).nullable().default(null),
});
export type ConflictItem = z.infer<typeof ConflictItemSchema>;

export const BriefFieldSchema = z.object({
  category: BriefCategorySchema,
  label: z.string().trim().min(1),
  value: z.string().trim().min(1),
  origin: BriefFieldOriginSchema,
  sourcePointIds: z.array(z.string()).default([]),
  clarificationNote: z.string().trim().nullable().default(null),
});
export type BriefField = z.infer<typeof BriefFieldSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  text: z.string().trim().min(1).max(300),
  checked: z.boolean().default(false),
  origin: ChecklistOriginSchema,
});
export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const ClientQuestionSchema = z.object({
  id: z.string().min(1),
  category: BriefCategorySchema,
  priority: QuestionPrioritySchema,
  priorityRank: z.number().int().min(1).max(4),
  text: z.string().trim().min(1).max(400),
  reasonLabel: z.string().trim().min(1).max(160),
  origin: QuestionOriginSchema,
  linkedConflictId: z.string().nullable().default(null),
  clientAnswer: z.string().trim().nullable().default(null),
  answeredAt: z.string().nullable().default(null),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const AppModeSchema = z.enum(["idle", "ai", "manual"]);
export type AppMode = z.infer<typeof AppModeSchema>;

/** Complete persisted draft state saved to browser localStorage. */
export const BriefReadyStateSchema = z.object({
  version: z.literal(1),
  mode: AppModeSchema,
  originalText: z.string(),
  discardedQuotesCount: z.number().int().nonnegative().default(0),
  manualModeReason: z.string().nullable().default(null),
  points: z.array(VerifiedPointSchema),
  conflicts: z.array(ConflictItemSchema),
  briefFields: z.array(BriefFieldSchema),
  checklist: z.array(ChecklistItemSchema),
  questions: z.array(ClientQuestionSchema),
  hasUserEdits: z.boolean().default(false),
  lastAnalyzedAt: z.string().nullable().default(null),
});
export type BriefReadyState = z.infer<typeof BriefReadyStateSchema>;

/** Builds a clean, empty BriefReady state for initial load or Clear all. */
export function createEmptyBriefReadyState(): BriefReadyState {
  return {
    version: 1,
    mode: "idle",
    originalText: "",
    discardedQuotesCount: 0,
    manualModeReason: null,
    points: [],
    conflicts: [],
    briefFields: CATEGORY_KEYS.map((key) => ({
      category: key,
      label: BRIEF_CATEGORIES[key].briefFieldLabel,
      value: TO_BE_CONFIRMED,
      origin: "to_be_confirmed",
      sourcePointIds: [],
      clarificationNote: null,
    })),
    checklist: [],
    questions: [],
    hasUserEdits: false,
    lastAnalyzedAt: null,
  };
}

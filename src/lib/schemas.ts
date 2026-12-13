import { z } from "zod";

export const MAX_REQUEST_CHARS = 5000;
export const TO_BE_CONFIRMED = "To be confirmed";

export const CATEGORY_KEYS = [
  "project_scope",
  "pages",
  "features",
  "deliverables",
  "content_and_provider",
  "budget",
  "deadline",
  "milestones",
  "constraints",
  "responsibilities",
  "technical_requirements",
  "design_preferences",
  "revisions",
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
 * Fixed 14 categories extracted and tracked across Review, Brief, and Questions.
 * Priority rank enforces question ordering:
 * 1 = Scope & deliverables, 2 = Deadline & budget, 3 = Content & responsibilities, 4 = Design & polish.
 */
export const BRIEF_CATEGORIES: Record<BriefCategory, CategoryMeta> = {
  project_scope: {
    key: "project_scope",
    label: "Project scope & objectives",
    briefFieldLabel: "Project Objectives & Scope",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion:
      "What is the primary goal, target audience, and overall scope for this project?",
  },
  deliverables: {
    key: "deliverables",
    label: "Deliverables",
    briefFieldLabel: "Scope & Deliverables",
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
    defaultMissingQuestion:
      "How many pages or screens are needed, and what should each include?",
  },
  features: {
    key: "features",
    label: "Features",
    briefFieldLabel: "Confirmed Features",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion:
      "Which features are required for launch versus optional for later?",
  },
  constraints: {
    key: "constraints",
    label: "Constraints",
    briefFieldLabel: "Constraints",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion:
      "Are there operational, legal, compliance, or resource constraints we must follow?",
  },
  technical_requirements: {
    key: "technical_requirements",
    label: "Technical requirements",
    briefFieldLabel: "Technical Requirements",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion:
      "Are there specific hosting platforms, CMS/stack requirements, integrations, or performance targets?",
  },
  definition_of_done: {
    key: "definition_of_done",
    label: "Definition of done",
    briefFieldLabel: "Acceptance Criteria (Definition of Done)",
    priorityRank: 1,
    priorityLabel: "High",
    defaultMissingQuestion:
      "What acceptance criteria will confirm the project is finished and ready for sign-off?",
  },
  deadline: {
    key: "deadline",
    label: "Deadline",
    briefFieldLabel: "Target Deadline",
    priorityRank: 2,
    priorityLabel: "High",
    defaultMissingQuestion: "What is your target launch date or hard deadline?",
  },
  milestones: {
    key: "milestones",
    label: "Milestones",
    briefFieldLabel: "Timeline & Milestones",
    priorityRank: 2,
    priorityLabel: "High",
    defaultMissingQuestion:
      "What intermediate milestones or review checkpoints do you expect before launch?",
  },
  budget: {
    key: "budget",
    label: "Budget",
    briefFieldLabel: "Budget",
    priorityRank: 2,
    priorityLabel: "High",
    defaultMissingQuestion:
      "What budget range or cap has been approved for this work?",
  },
  content_and_provider: {
    key: "content_and_provider",
    label: "Content & who provides it",
    briefFieldLabel: "Content & Provider",
    priorityRank: 3,
    priorityLabel: "Medium",
    defaultMissingQuestion:
      "Who will provide the final text copy, images, and brand assets, and by when?",
  },
  responsibilities: {
    key: "responsibilities",
    label: "Responsibilities",
    briefFieldLabel: "Client & Team Responsibilities",
    priorityRank: 3,
    priorityLabel: "Medium",
    defaultMissingQuestion:
      "Who owns hosting, domain setup, QA testing, and ongoing maintenance?",
  },
  revisions: {
    key: "revisions",
    label: "Revisions",
    briefFieldLabel: "Revisions Policy",
    priorityRank: 3,
    priorityLabel: "Medium",
    defaultMissingQuestion:
      "How many revision rounds should be included at each milestone?",
  },
  design_preferences: {
    key: "design_preferences",
    label: "Design preferences",
    briefFieldLabel: "Design Preferences",
    priorityRank: 4,
    priorityLabel: "Low",
    defaultMissingQuestion:
      "Can you share brand guidelines or 2-3 reference sites you like?",
  },
};

const CATEGORY_ALIASES: Record<string, BriefCategory> = {
  project_scope: "project_scope",
  project_goal: "project_scope",
  project_objectives: "project_scope",
  objectives: "project_scope",
  goal: "project_scope",
  goals: "project_scope",
  scope: "project_scope",
  overview: "project_scope",
  pages: "pages",
  page: "pages",
  screens: "pages",
  sitemap: "pages",
  features: "features",
  feature: "features",
  functionality: "features",
  capabilities: "features",
  deliverables: "deliverables",
  deliverable: "deliverables",
  outputs: "deliverables",
  content_and_provider: "content_and_provider",
  content: "content_and_provider",
  content_provider: "content_and_provider",
  copy: "content_and_provider",
  assets: "content_and_provider",
  budget: "budget",
  cost: "budget",
  pricing: "budget",
  price: "budget",
  deadline: "deadline",
  timeline: "deadline",
  launch_date: "deadline",
  due_date: "deadline",
  schedule: "deadline",
  milestones: "milestones",
  milestone: "milestones",
  phases: "milestones",
  checkpoints: "milestones",
  constraints: "constraints",
  constraint: "constraints",
  limitations: "constraints",
  assumptions: "constraints",
  responsibilities: "responsibilities",
  responsibility: "responsibilities",
  ownership: "responsibilities",
  roles: "responsibilities",
  technical_requirements: "technical_requirements",
  technical: "technical_requirements",
  tech: "technical_requirements",
  tech_stack: "technical_requirements",
  integrations: "technical_requirements",
  hosting: "technical_requirements",
  performance: "technical_requirements",
  design_preferences: "design_preferences",
  design: "design_preferences",
  ui: "design_preferences",
  ux: "design_preferences",
  branding: "design_preferences",
  style: "design_preferences",
  aesthetics: "design_preferences",
  revisions: "revisions",
  revision: "revisions",
  feedback_rounds: "revisions",
  changes: "revisions",
  definition_of_done: "definition_of_done",
  acceptance_criteria: "definition_of_done",
  done: "definition_of_done",
  signoff: "definition_of_done",
  sign_off: "definition_of_done",
  qa: "definition_of_done",
};

/** Maps raw LLM or legacy category labels into the canonical 14 BriefCategory keys. */
export function normalizeCategoryKey(raw: string): BriefCategory | null {
  const normalized = raw
    .trim()
    .toLowerCase()
    .replace(/[\s&-]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
  return CATEGORY_ALIASES[normalized] ?? null;
}

export const PointStatusSchema = z.enum([
  "Confirmed",
  "Partially Specified",
  "Missing",
]);
export type PointStatus = z.infer<typeof PointStatusSchema>;

/** Normalizes legacy ("Unclear") or LLM status variants into canonical PointStatus. */
export function normalizePointStatus(raw: string): PointStatus {
  const lower = raw.trim().toLowerCase();
  if (lower === "confirmed" || lower === "clear") {
    return "Confirmed";
  }
  if (lower === "missing" || lower === "absent" || lower === "none") {
    return "Missing";
  }
  return "Partially Specified";
}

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
  vague_flag: "Partially specified wording",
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
  baselineScopeText: z
    .string()
    .trim()
    .max(
      MAX_REQUEST_CHARS,
      `Agreed scope baseline must be ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
    )
    .optional()
    .default(""),
});
export type AnalyzeRequestInput = z.infer<typeof AnalyzeRequestInputSchema>;

/** Candidate point returned by the LLM before deterministic quote verification. */
export const ModelCandidatePointSchema = z.object({
  category: BriefCategorySchema,
  status: z.enum(["Confirmed", "Partially Specified"]),
  label: z.string().trim().min(1).max(140),
  value: z.string().trim().min(1).max(500),
  quote: z.string().trim().min(1).max(700),
  reason: z.string().trim().min(1).max(500),
  dependsOnVagueWord: z.boolean().optional().default(false),
});
export type ModelCandidatePoint = z.infer<typeof ModelCandidatePointSchema>;

export const ModelConflictCandidateSchema = z.object({
  category: BriefCategorySchema,
  description: z.string().trim().min(1).max(350),
  optionA: z.object({
    label: z.string().trim().min(1).max(220),
    quote: z.string().trim().min(1).max(600),
  }),
  optionB: z.object({
    label: z.string().trim().min(1).max(220),
    quote: z.string().trim().min(1).max(600),
  }),
});
export type ModelConflictCandidate = z.infer<typeof ModelConflictCandidateSchema>;

export const ModelQuestionCandidateSchema = z.object({
  category: BriefCategorySchema,
  question: z.string().trim().min(1).max(320),
  reasonLabel: z.string().trim().min(1).max(140),
});
export type ModelQuestionCandidate = z.infer<typeof ModelQuestionCandidateSchema>;

export const RiskTypeSchema = z.enum([
  "unrealistic_deadline",
  "budget_overrun",
  "missing_dependency",
  "delayed_client_content",
  "unclear_responsibility",
  "technical_risk",
]);
export type RiskType = z.infer<typeof RiskTypeSchema>;

export const ModelRiskCandidateSchema = z.object({
  riskType: RiskTypeSchema,
  severity: QuestionPrioritySchema,
  title: z.string().trim().min(1).max(160),
  whyItMatters: z.string().trim().min(1).max(400),
  linkedCategory: BriefCategorySchema.nullable().optional().default(null),
  quote: z.string().trim().max(600).nullable().optional().default(null),
});
export type ModelRiskCandidate = z.infer<typeof ModelRiskCandidateSchema>;

export const ModelScopeCreepCandidateSchema = z.object({
  category: BriefCategorySchema,
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().min(1).max(400),
  quote: z.string().trim().min(1).max(600),
  costImplication: z.string().trim().min(1).max(240),
  deadlineImplication: z.string().trim().min(1).max(240),
});
export type ModelScopeCreepCandidate = z.infer<
  typeof ModelScopeCreepCandidateSchema
>;

/** Strict JSON schema expected from the OpenAI-compatible model endpoint. */
export const ModelAnalysisOutputSchema = z.object({
  executiveSummary: z.string().trim().max(600).optional().default(""),
  points: z.array(ModelCandidatePointSchema).max(50),
  conflicts: z.array(ModelConflictCandidateSchema).max(12).optional().default([]),
  questions: z.array(ModelQuestionCandidateSchema).max(25).optional().default([]),
  risks: z.array(ModelRiskCandidateSchema).max(15).optional().default([]),
  scopeCreep: z.array(ModelScopeCreepCandidateSchema).max(15).optional().default([]),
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
    quote: z.string().trim().min(1).max(700).nullable(),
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

export const RiskItemSchema = z.object({
  id: z.string().min(1),
  riskType: RiskTypeSchema,
  severity: QuestionPrioritySchema,
  title: z.string().trim().min(1),
  whyItMatters: z.string().trim().min(1),
  linkedCategory: BriefCategorySchema.nullable().default(null),
  quote: z.string().trim().min(1).nullable().default(null),
  startIndex: z.number().int().nonnegative().nullable().default(null),
  endIndex: z.number().int().nonnegative().nullable().default(null),
});
export type RiskItem = z.infer<typeof RiskItemSchema>;

export const ScopeCreepStatusSchema = z.enum([
  "new_request",
  "approved_change",
  "deferred",
]);
export type ScopeCreepStatus = z.infer<typeof ScopeCreepStatusSchema>;

export const ScopeCreepItemSchema = z.object({
  id: z.string().min(1),
  category: BriefCategorySchema,
  title: z.string().trim().min(1),
  description: z.string().trim().min(1),
  quote: z.string().trim().min(1),
  startIndex: z.number().int().nonnegative(),
  endIndex: z.number().int().nonnegative(),
  costImplication: z.string().trim().min(1),
  deadlineImplication: z.string().trim().min(1),
  status: ScopeCreepStatusSchema.default("new_request"),
});
export type ScopeCreepItem = z.infer<typeof ScopeCreepItemSchema>;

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
  resolved: z.boolean().default(false),
  clientAnswer: z.string().trim().nullable().default(null),
  answeredAt: z.string().nullable().default(null),
});
export type ClientQuestion = z.infer<typeof ClientQuestionSchema>;

export const AnswerHistoryEntrySchema = z.object({
  id: z.string().min(1),
  questionId: z.string().min(1),
  questionText: z.string().trim().min(1),
  category: BriefCategorySchema,
  answer: z.string().trim().min(1),
  recordedAt: z.string().min(1),
});
export type AnswerHistoryEntry = z.infer<typeof AnswerHistoryEntrySchema>;

export const ChangeHistoryTypeSchema = z.enum([
  "edit",
  "label_change",
  "client_answer",
  "conflict_choice",
]);
export type ChangeHistoryType = z.infer<typeof ChangeHistoryTypeSchema>;

export const ChangeHistoryEntrySchema = z.object({
  id: z.string().min(1),
  timestamp: z.string().min(1),
  type: ChangeHistoryTypeSchema,
  target: z.string().trim().min(1),
  before: z.string().trim().min(1),
  after: z.string().trim().min(1),
});
export type ChangeHistoryEntry = z.infer<typeof ChangeHistoryEntrySchema>;

export const AppModeSchema = z.enum(["idle", "ai", "manual"]);
export type AppMode = z.infer<typeof AppModeSchema>;

/** Complete persisted draft state saved to browser localStorage. */
export const BriefReadyStateSchema = z.object({
  version: z.literal(2),
  mode: AppModeSchema,
  originalText: z.string(),
  baselineScopeText: z.string().default(""),
  executiveSummary: z.string().default(""),
  executiveSummaryOrigin: BriefFieldOriginSchema.default("to_be_confirmed"),
  discardedQuotesCount: z.number().int().nonnegative().default(0),
  manualModeReason: z.string().nullable().default(null),
  points: z.array(VerifiedPointSchema),
  conflicts: z.array(ConflictItemSchema),
  risks: z.array(RiskItemSchema).default([]),
  scopeCreepItems: z.array(ScopeCreepItemSchema).default([]),
  briefFields: z.array(BriefFieldSchema),
  checklist: z.array(ChecklistItemSchema),
  questions: z.array(ClientQuestionSchema),
  answerHistory: z.array(AnswerHistoryEntrySchema).default([]),
  changeHistory: z.array(ChangeHistoryEntrySchema).default([]),
  hasUserEdits: z.boolean().default(false),
  lastAnalyzedAt: z.string().nullable().default(null),
});
export type BriefReadyState = z.infer<typeof BriefReadyStateSchema>;

/** Builds a clean, empty BriefReady state for initial load or Clear all. */
export function createEmptyBriefReadyState(): BriefReadyState {
  return {
    version: 2,
    mode: "idle",
    originalText: "",
    baselineScopeText: "",
    executiveSummary: "",
    executiveSummaryOrigin: "to_be_confirmed",
    discardedQuotesCount: 0,
    manualModeReason: null,
    points: [],
    conflicts: [],
    risks: [],
    scopeCreepItems: [],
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
    answerHistory: [],
    changeHistory: [],
    hasUserEdits: false,
    lastAnalyzedAt: null,
  };
}

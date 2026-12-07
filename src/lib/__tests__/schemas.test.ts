import { describe, expect, it } from "vitest";
import {
  AnalyzeRequestInputSchema,
  BRIEF_CATEGORIES,
  BriefReadyStateSchema,
  CATEGORY_KEYS,
  createEmptyBriefReadyState,
  MAX_REQUEST_CHARS,
  ModelAnalysisOutputSchema,
  normalizeCategoryKey,
  normalizePointStatus,
  TO_BE_CONFIRMED,
  VerifiedPointSchema,
} from "@/lib/schemas";

describe("AnalyzeRequestInputSchema", () => {
  it("accepts valid non-empty request within character limit", () => {
    const result = AnalyzeRequestInputSchema.safeParse({
      requestText: "Build a bakery website with a Menu page and contact form.",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty or whitespace-only requests", () => {
    expect(
      AnalyzeRequestInputSchema.safeParse({ requestText: "" }).success,
    ).toBe(false);
    expect(
      AnalyzeRequestInputSchema.safeParse({ requestText: "   \n\t  " }).success,
    ).toBe(false);
  });

  it("rejects requests exceeding 5,000 characters", () => {
    const tooLong = "a".repeat(MAX_REQUEST_CHARS + 1);
    const result = AnalyzeRequestInputSchema.safeParse({
      requestText: tooLong,
    });
    expect(result.success).toBe(false);
  });
});

describe("Category & Status normalizers", () => {
  it("maps legacy and common LLM category aliases into the 14 canonical keys", () => {
    expect(normalizeCategoryKey("project_goal")).toBe("project_scope");
    expect(normalizeCategoryKey("timeline")).toBe("deadline");
    expect(normalizeCategoryKey("content")).toBe("content_and_provider");
    expect(normalizeCategoryKey("tech_stack")).toBe("technical_requirements");
    expect(normalizeCategoryKey("acceptance_criteria")).toBe("definition_of_done");
    expect(normalizeCategoryKey("milestones")).toBe("milestones");
    expect(normalizeCategoryKey("revisions")).toBe("revisions");
    expect(normalizeCategoryKey("completely_unknown_field")).toBeNull();
  });

  it("normalizes status variants cleanly", () => {
    expect(normalizePointStatus("Confirmed")).toBe("Confirmed");
    expect(normalizePointStatus("Unclear")).toBe("Partially Specified");
    expect(normalizePointStatus("Partially Specified")).toBe(
      "Partially Specified",
    );
    expect(normalizePointStatus("Missing")).toBe("Missing");
  });
});

describe("ModelAnalysisOutputSchema", () => {
  it("validates structured model candidate points, conflicts, risks, and questions", () => {
    const parsed = ModelAnalysisOutputSchema.safeParse({
      executiveSummary: "Bakery site with Menu page.",
      points: [
        {
          category: "pages",
          status: "Confirmed",
          label: "Menu page",
          value: "Menu page",
          quote: "Menu page",
          reason: "Explicitly requested by the client.",
        },
      ],
      conflicts: [],
      questions: [
        {
          category: "deadline",
          question: "What is your target launch date?",
          reasonLabel: "Missing deadline",
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects unknown categories from strict schema", () => {
    const invalidCategory = ModelAnalysisOutputSchema.safeParse({
      points: [
        {
          category: "hosting_tier",
          status: "Confirmed",
          label: "Hosting",
          value: "Vercel",
          quote: "Vercel",
          reason: "Stated.",
        },
      ],
    });
    expect(invalidCategory.success).toBe(false);
  });
});

describe("VerifiedPointSchema invariants", () => {
  it("rejects Missing points that carry a quote or value", () => {
    const withQuote = VerifiedPointSchema.safeParse({
      id: "p-1",
      category: "budget",
      status: "Missing",
      label: "Budget",
      value: null,
      quote: "$5,000",
      startIndex: null,
      endIndex: null,
      reason: "Not mentioned",
      origin: "missing_check",
    });
    expect(withQuote.success).toBe(false);

    const withValue = VerifiedPointSchema.safeParse({
      id: "p-2",
      category: "budget",
      status: "Missing",
      label: "Budget",
      value: "$5,000",
      quote: null,
      startIndex: null,
      endIndex: null,
      reason: "Not mentioned",
      origin: "missing_check",
    });
    expect(withValue.success).toBe(false);
  });

  it("never allows user-edited or client-clarification points to carry an original quote", () => {
    const editedWithQuote = VerifiedPointSchema.safeParse({
      id: "p-3",
      category: "deadline",
      status: "Confirmed",
      label: "Launch date",
      value: "Oct 15",
      quote: "Oct 15",
      startIndex: 0,
      endIndex: 6,
      reason: "Edited by user",
      origin: "edited_by_you",
    });
    expect(editedWithQuote.success).toBe(false);

    const validEdited = VerifiedPointSchema.safeParse({
      id: "p-5",
      category: "budget",
      status: "Confirmed",
      label: "Approved budget",
      value: "$3,000",
      quote: null,
      startIndex: null,
      endIndex: null,
      reason: "Confirmed on call",
      origin: "edited_by_you",
    });
    expect(validEdited.success).toBe(true);
  });
});

describe("BriefReadyStateSchema & 14 category defaults", () => {
  it("covers all 14 fixed categories with To be confirmed defaults", () => {
    const empty = createEmptyBriefReadyState();
    const parsed = BriefReadyStateSchema.safeParse(empty);
    expect(parsed.success).toBe(true);
    expect(empty.briefFields).toHaveLength(CATEGORY_KEYS.length);
    expect(CATEGORY_KEYS).toHaveLength(14);
    for (const field of empty.briefFields) {
      expect(field.value).toBe(TO_BE_CONFIRMED);
      expect(field.origin).toBe("to_be_confirmed");
    }
  });

  it("orders question priority ranks from scope (1) through design (4)", () => {
    expect(BRIEF_CATEGORIES.deliverables.priorityRank).toBe(1);
    expect(BRIEF_CATEGORIES.deadline.priorityRank).toBe(2);
    expect(BRIEF_CATEGORIES.budget.priorityRank).toBe(2);
    expect(BRIEF_CATEGORIES.content_and_provider.priorityRank).toBe(3);
    expect(BRIEF_CATEGORIES.responsibilities.priorityRank).toBe(3);
    expect(BRIEF_CATEGORIES.design_preferences.priorityRank).toBe(4);
  });
});

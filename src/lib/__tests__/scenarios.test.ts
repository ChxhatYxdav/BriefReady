import { describe, expect, it } from "vitest";
import {
  runManualAnalysisPipeline,
  runVerifiedAnalysisPipeline,
} from "@/lib/analysis-pipeline";
import { CATEGORY_KEYS, TO_BE_CONFIRMED } from "@/lib/schemas";
import { recordQuestionAnswerInState } from "@/lib/state-mutations";

describe("Phase 10 required scenario suite", () => {
  it("1. Very vague client request flags vague wording, generates risks, and keeps brief To be confirmed", () => {
    const state = runVerifiedAnalysisPipeline("Build a modern website quickly.", {
      executiveSummary: "",
      points: [],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    expect(
      state.points.some(
        (p) => p.status === "Partially Specified" && p.quote === "modern",
      ),
    ).toBe(true);
    expect(
      state.points.some(
        (p) => p.status === "Partially Specified" && p.quote === "quickly",
      ),
    ).toBe(true);
    expect(state.briefFields.every((f) => f.value === TO_BE_CONFIRMED)).toBe(
      true,
    );
    expect(state.risks.some((r) => r.riskType === "unrealistic_deadline")).toBe(
      true,
    );
  });

  it("2. Detailed project request preserves extracted Pages, Features, Budget, Deadline, Constraints, Responsibilities, Content, and DoD", () => {
    const request = [
      "Goal: Capture SaaS waitlist signups.",
      "Pages: Home, Pricing, Docs, Contact",
      "Features: Waitlist form, blog",
      "Deliverables: Responsive site and CMS",
      "Content: Client provides copy and photos",
      "Budget: $5,000",
      "Deadline: November 15",
      "Constraints: Must comply with GDPR",
      "Responsibilities: Team builds and deploys; client owns DNS",
      "Definition of done: Passes Lighthouse 90+ and client sign-off",
    ].join("\n");

    const state = runManualAnalysisPipeline(request, "Deterministic extraction");
    const statusOf = (cat: string) =>
      state.points.find((p) => p.category === cat)?.status;

    expect(statusOf("pages")).toBe("Confirmed");
    expect(statusOf("features")).toBe("Confirmed");
    expect(statusOf("deliverables")).toBe("Confirmed");
    expect(statusOf("content_and_provider")).toBe("Confirmed");
    expect(statusOf("budget")).toBe("Confirmed");
    expect(statusOf("deadline")).toBe("Confirmed");
    expect(statusOf("constraints")).toBe("Confirmed");
    expect(statusOf("responsibilities")).toBe("Confirmed");
    expect(statusOf("definition_of_done")).toBe("Confirmed");

    // Questions must NOT ask about already Confirmed categories.
    const questionCategories = new Set(state.questions.map((q) => q.category));
    expect(questionCategories.has("budget")).toBe(false);
    expect(questionCategories.has("deadline")).toBe(false);
    expect(questionCategories.has("pages")).toBe(false);
  });

  it("3. Conflicting client conversation detects both contradictions without silently choosing one", () => {
    const request =
      "Keep it a 1-page site with max budget $1,500. Actually we need 5 separate pages and can spend $4,500.";

    const state = runManualAnalysisPipeline(request, "Conflict check");
    expect(state.conflicts.some((c) => c.category === "budget")).toBe(true);
    expect(state.conflicts.some((c) => c.category === "pages")).toBe(true);

    expect(
      state.briefFields.find((f) => f.category === "budget")?.value,
    ).toBe(TO_BE_CONFIRMED);
    expect(
      state.briefFields.find((f) => f.category === "pages")?.value,
    ).toBe(TO_BE_CONFIRMED);
  });

  it("4 & 5. Requests missing budget or missing deadline flag exact missing category and ask prioritized question", () => {
    const missingBudgetState = runManualAnalysisPipeline(
      "Pages: Home, Contact\nDeadline: Nov 10",
      "Check",
    );
    expect(
      missingBudgetState.points.find((p) => p.category === "budget")?.status,
    ).toBe("Missing");
    expect(
      missingBudgetState.questions.some((q) => q.category === "budget"),
    ).toBe(true);
    expect(
      missingBudgetState.questions.some((q) => q.category === "deadline"),
    ).toBe(false);

    const missingDeadlineState = runManualAnalysisPipeline(
      "Pages: Home, Contact\nBudget: $3,000",
      "Check",
    );
    expect(
      missingDeadlineState.points.find((p) => p.category === "deadline")?.status,
    ).toBe("Missing");
    expect(
      missingDeadlineState.questions.some((q) => q.category === "deadline"),
    ).toBe(true);
    expect(
      missingDeadlineState.questions.some((q) => q.category === "budget"),
    ).toBe(false);
  });

  it("6. Request with complete information across all 14 categories produces 0 Missing and 0 unnecessary questions", () => {
    const completeRequest = [
      "Project scope: Launch B2B consulting site for lead generation",
      "Pages: Home, Services, Case Studies, Contact",
      "Features: Consultation booking form",
      "Deliverables: Web app and CMS setup",
      "Content: Marketing team provides copy and photography by Oct 20",
      "Budget: $8,000 fixed",
      "Deadline: November 30",
      "Milestones: Wireframes Nov 1, Staging Nov 15, Launch Nov 30",
      "Constraints: WCAG AA compliance required",
      "Responsibilities: Agency builds and deploys; client manages DNS",
      "Technical requirements: Next.js hosted on Vercel",
      "Design preferences: Navy and warm cream palette per PDF brand book",
      "Revisions: Two rounds of design revisions included",
      "Definition of done: Staging QA sign-off and zero broken links",
    ].join("\n");

    const state = runManualAnalysisPipeline(completeRequest, "Complete test");
    for (const cat of CATEGORY_KEYS) {
      expect(
        state.points.find((p) => p.category === cat)?.status,
      ).toBe("Confirmed");
    }
    expect(state.points.filter((p) => p.status === "Missing")).toHaveLength(0);
    expect(state.questions).toHaveLength(0);
  });

  it("7. New scope added after approval detects scope creep with cost/deadline implications and answers update all sections", () => {
    const baseline =
      "Approved Scope: Home, Menu, and Contact pages with a contact form. Budget $3,500, deadline Nov 15.";
    const newRequest =
      "Pages: Home, Menu, Contact, Blog\nFeatures: Online catering booking portal with Stripe payments";

    const state = runManualAnalysisPipeline(newRequest, "Scope creep check", {
      baselineScopeText: baseline,
    });

    expect(state.scopeCreepItems.length).toBeGreaterThanOrEqual(2);
    expect(
      state.scopeCreepItems.every(
        (item) => item.costImplication && item.deadlineImplication,
      ),
    ).toBe(true);

    // Record answer for missing budget and verify cascading update across points, questions, brief, and answerHistory.
    const budgetQ = state.questions.find((q) => q.category === "budget");
    expect(budgetQ).toBeDefined();

    const updated = recordQuestionAnswerInState(
      state,
      budgetQ!.id,
      "$4,800 approved for change order",
    );
    expect(
      updated.points.find((p) => p.category === "budget")?.status,
    ).toBe("Confirmed");
    expect(
      updated.questions.find((q) => q.id === budgetQ!.id)?.resolved,
    ).toBe(true);
    expect(
      updated.briefFields.find((f) => f.category === "budget")?.value,
    ).toBe("$4,800 approved for change order");
    expect(updated.answerHistory).toHaveLength(1);
  });
});

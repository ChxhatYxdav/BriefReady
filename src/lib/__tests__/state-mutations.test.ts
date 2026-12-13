import { describe, expect, it } from "vitest";
import {
  runManualAnalysisPipeline,
  runVerifiedAnalysisPipeline,
} from "@/lib/analysis-pipeline";
import { BriefReadyStateSchema, TO_BE_CONFIRMED } from "@/lib/schemas";
import {
  addChecklistItemInState,
  addManualPointInState,
  addQuestionInState,
  editQuestionInState,
  recordQuestionAnswerInState,
  removeQuestionInState,
  reopenQuestionInState,
  resolveConflictInState,
  toggleChecklistItemInState,
  updateBriefFieldInState,
  updatePointInState,
  updateScopeCreepStatusInState,
} from "@/lib/state-mutations";

describe("state-mutations provenance, answer cascade, and conflicts", () => {
  it("marks a Missing point changed to Confirmed as edited_by_you with no quote and updates brief", () => {
    const initial = runManualAnalysisPipeline(
      "Build a modern website.",
      "Manual mode",
    );
    const missingBudget = initial.points.find(
      (p) => p.category === "budget" && p.status === "Missing",
    );
    expect(missingBudget).toBeDefined();

    const updated = updatePointInState(initial, {
      pointId: missingBudget!.id,
      status: "Confirmed",
      label: "Budget cap",
      value: "$4,500",
    });

    expect(updated.hasUserEdits).toBe(true);
    const editedPoint = updated.points.find((p) => p.id === missingBudget!.id);
    expect(editedPoint?.status).toBe("Confirmed");
    expect(editedPoint?.origin).toBe("edited_by_you");
    expect(editedPoint?.quote).toBeNull();

    const budgetField = updated.briefFields.find((f) => f.category === "budget");
    expect(budgetField?.value).toBe("$4,500");
    expect(budgetField?.origin).toBe("edited_by_you");
    expect(BriefReadyStateSchema.safeParse(updated).success).toBe(true);
  });

  it("strips original quote when a user edits a quote-backed point", () => {
    const initial = runManualAnalysisPipeline(
      "Build a modern website.",
      "Manual mode",
    );
    const vagueModern = initial.points.find(
      (p) => p.origin === "vague_flag" && p.quote === "modern",
    );
    expect(vagueModern).toBeDefined();

    const updated = updatePointInState(initial, {
      pointId: vagueModern!.id,
      status: "Confirmed",
      label: "Minimal editorial layout",
      value: "Warm editorial layout with serif headings",
    });

    const edited = updated.points.find((p) => p.id === vagueModern!.id);
    expect(edited?.origin).toBe("edited_by_you");
    expect(edited?.quote).toBeNull();
    expect(BriefReadyStateSchema.safeParse(updated).success).toBe(true);
  });

  it("adds a manual point labeled edited_by_you and updates deliverables checklist", () => {
    const initial = runManualAnalysisPipeline(
      "Build a website.",
      "Manual mode",
    );

    const updated = addManualPointInState(initial, {
      category: "pages",
      status: "Confirmed",
      label: "Menu page",
      value: "Seasonal menu page",
    });

    expect(
      updated.points.some(
        (p) => p.category === "pages" && p.status === "Missing",
      ),
    ).toBe(false);

    const pagesField = updated.briefFields.find((f) => f.category === "pages");
    expect(pagesField?.value).toBe("Seasonal menu page");
    expect(pagesField?.origin).toBe("edited_by_you");
    expect(updated.checklist[0].text).toBe("Seasonal menu page");
  });

  it("labels user-edited brief fields as edited_by_you and resets blank values to To be confirmed", () => {
    const initial = runManualAnalysisPipeline("Need a website.", "Manual mode");
    const edited = updateBriefFieldInState(initial, "budget", "$3,200");
    const budget = edited.briefFields.find((f) => f.category === "budget");
    expect(budget?.value).toBe("$3,200");
    expect(budget?.origin).toBe("edited_by_you");

    const cleared = updateBriefFieldInState(edited, "budget", "   ");
    const resetBudget = cleared.briefFields.find((f) => f.category === "budget");
    expect(resetBudget?.value).toBe(TO_BE_CONFIRMED);
    expect(resetBudget?.origin).toBe("to_be_confirmed");
  });

  it("adds checklist items labeled added_by_you and toggles checked state", () => {
    const initial = runManualAnalysisPipeline("Need a website.", "Manual mode");
    const added = addChecklistItemInState(initial, "Analytics setup");
    expect(added.checklist).toHaveLength(1);
    expect(added.checklist[0].origin).toBe("added_by_you");
    const toggled = toggleChecklistItemInState(added, added.checklist[0].id);
    expect(toggled.checklist[0].checked).toBe(true);
  });

  it("adds, edits, and removes questions in priority order", () => {
    const initial = runManualAnalysisPipeline("Need a website.", "Manual mode");
    const added = addQuestionInState(
      initial,
      "deliverables",
      "Should we include source files?",
    );
    const custom = added.questions.find(
      (q) => q.text === "Should we include source files?",
    );
    expect(custom?.origin).toBe("added_by_you");

    const edited = editQuestionInState(
      added,
      custom!.id,
      "Do you need editable Figma files?",
    );
    expect(edited.questions.find((q) => q.id === custom!.id)?.origin).toBe(
      "edited_by_you",
    );

    const removed = removeQuestionInState(edited, custom!.id);
    expect(removed.questions.some((q) => q.id === custom!.id)).toBe(false);
  });

  it("cascades recorded client answers across requirement status, question resolution, brief, and answerHistory", () => {
    const request = "Need a modern bakery website quickly.";
    const initial = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const deadlineQ = initial.questions.find((q) => q.category === "deadline");
    expect(deadlineQ).toBeDefined();

    const answered = recordQuestionAnswerInState(
      initial,
      deadlineQ!.id,
      "Launch by November 20 before holiday orders",
    );

    expect(answered.originalText).toBe(request);
    expect(
      answered.points.find((p) => p.category === "deadline")?.status,
    ).toBe("Confirmed");
    const updatedQ = answered.questions.find((q) => q.id === deadlineQ!.id);
    expect(updatedQ?.resolved).toBe(true);
    expect(updatedQ?.clientAnswer).toBe(
      "Launch by November 20 before holiday orders",
    );
    expect(answered.answerHistory).toHaveLength(1);
    expect(answered.answerHistory[0].answer).toBe(
      "Launch by November 20 before holiday orders",
    );

    const deadlineField = answered.briefFields.find(
      (f) => f.category === "deadline",
    );
    expect(deadlineField?.value).toBe(
      "Launch by November 20 before holiday orders",
    );
    expect(deadlineField?.origin).toBe("client_clarification");

    const reopened = reopenQuestionInState(answered, deadlineQ!.id);
    expect(
      reopened.questions.find((q) => q.id === deadlineQ!.id)?.resolved,
    ).toBe(false);
    expect(reopened.answerHistory).toHaveLength(1);
  });

  it("labels user-chosen conflict resolution 'chosen_by_you', keeps question open, and updates scope creep status", () => {
    const request =
      "Keep it a 1-page site. Also build separate Home, Menu, and Contact pages.";
    const initial = runVerifiedAnalysisPipeline(
      request,
      {
        executiveSummary: "",
        points: [],
        conflicts: [
          {
            category: "pages",
            description: "Scope says both 1-page site and 3 separate pages.",
            optionA: { label: "1-page site", quote: "1-page site" },
            optionB: {
              label: "3 pages (Home, Menu, Contact)",
              quote: "Home, Menu, and Contact pages",
            },
          },
        ],
        questions: [],
        risks: [],
        scopeCreep: [
          {
            category: "features",
            title: "Catering portal",
            description: "New feature outside baseline",
            quote: "Home, Menu, and Contact pages",
            costImplication: "Adds scope",
            deadlineImplication: "Adds time",
          },
        ],
      },
      { baselineScopeText: "1-page site only." },
    );

    const conflict = initial.conflicts[0];
    const conflictQuestion = initial.questions.find(
      (q) => q.linkedConflictId === conflict.id,
    );
    expect(conflictQuestion).toBeDefined();

    const choseB = resolveConflictInState(initial, conflict.id, "chose_b");
    const chosenField = choseB.briefFields.find((f) => f.category === "pages");
    expect(chosenField?.value).toBe("3 pages (Home, Menu, Contact)");
    expect(chosenField?.origin).toBe("chosen_by_you");
    expect(
      choseB.questions.find((q) => q.id === conflictQuestion!.id)?.resolved,
    ).toBe(false);

    const clarified = recordQuestionAnswerInState(
      choseB,
      conflictQuestion!.id,
      "Confirmed: 3 separate pages (Home, Menu, Contact)",
    );
    expect(
      clarified.briefFields.find((f) => f.category === "pages")?.origin,
    ).toBe("client_clarification");
    expect(clarified.conflicts[0].resolution).toBe("client_clarification");

    const updatedCreep = updateScopeCreepStatusInState(
      clarified,
      clarified.scopeCreepItems[0].id,
      "approved_change",
    );
    expect(updatedCreep.scopeCreepItems[0].status).toBe("approved_change");
  });

  it("records edit, label_change, client_answer, and conflict_choice in changeHistory with timestamp, before, and after", () => {
    const request =
      "Keep it a 1-page site with modern design. Also separate Home and Contact pages.";
    let state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [
        {
          category: "design_preferences",
          status: "Partially Specified",
          label: "Modern look",
          value: "modern design",
          quote: "modern design",
          reason: "Subjective styling.",
          dependsOnVagueWord: true,
        },
      ],
      conflicts: [
        {
          category: "pages",
          description: "1-page vs 2 pages.",
          optionA: { label: "1-page site", quote: "1-page site" },
          optionB: {
            label: "Home and Contact",
            quote: "Home and Contact pages",
          },
        },
      ],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    // 1. Label / status change on Review
    const designPoint = state.points.find(
      (p) => p.category === "design_preferences",
    )!;
    state = updatePointInState(state, {
      pointId: designPoint.id,
      status: "Confirmed",
      label: "Editorial minimal aesthetic",
      value: "Warm editorial palette",
    });

    // 2. Conflict choice
    state = resolveConflictInState(state, state.conflicts[0].id, "chose_b");

    // 3. Direct Brief edit
    state = updateBriefFieldInState(state, "budget", "$4,000 fixed");

    // 4. Recorded client answer
    const budgetQ = state.questions.find((q) => q.category === "revisions")!;
    state = recordQuestionAnswerInState(
      state,
      budgetQ.id,
      "2 rounds of design revisions",
    );

    expect(state.changeHistory).toHaveLength(4);
    expect(state.changeHistory.map((e) => e.type)).toEqual([
      "label_change",
      "conflict_choice",
      "edit",
      "client_answer",
    ]);

    expect(state.changeHistory[0].before).toContain(
      "[Partially Specified] Modern look",
    );
    expect(state.changeHistory[0].after).toContain(
      "[Confirmed] Editorial minimal aesthetic: Warm editorial palette",
    );

    expect(state.changeHistory[1].before).toContain("Unresolved");
    expect(state.changeHistory[1].after).toContain("Option B (Home and Contact)");

    expect(state.changeHistory[2].target).toBe("Brief · Budget");
    expect(state.changeHistory[2].before).toBe(TO_BE_CONFIRMED);
    expect(state.changeHistory[2].after).toBe("$4,000 fixed");

    expect(state.changeHistory[3].before).toContain("No answer recorded");
    expect(state.changeHistory[3].after).toContain("2 rounds of design revisions");
    for (const entry of state.changeHistory) {
      expect(Number.isNaN(Date.parse(entry.timestamp))).toBe(false);
    }
    expect(BriefReadyStateSchema.safeParse(state).success).toBe(true);
  });
});

import { describe, expect, it } from "vitest";
import { runManualAnalysisPipeline } from "@/lib/analysis-pipeline";
import { BriefReadyStateSchema, TO_BE_CONFIRMED } from "@/lib/schemas";
import {
  addManualPointInState,
  updatePointInState,
} from "@/lib/state-mutations";

describe("state-mutations Change 2 provenance rules", () => {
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
    expect(editedPoint?.startIndex).toBeNull();
    expect(editedPoint?.endIndex).toBeNull();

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
    expect(edited?.startIndex).toBeNull();
    expect(edited?.endIndex).toBeNull();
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
    expect(pagesField?.value).not.toBe(TO_BE_CONFIRMED);

    expect(updated.checklist).toHaveLength(1);
    expect(updated.checklist[0].text).toBe("Seasonal menu page");
    expect(updated.checklist[0].origin).toBe("edited_by_you");
  });
});


import {
  addChecklistItemInState,
  addQuestionInState,
  editQuestionInState,
  removeQuestionInState,
  toggleChecklistItemInState,
  updateBriefFieldInState,
} from "@/lib/state-mutations";

describe("Phase 5 brief, checklist, and question mutations", () => {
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
    expect(added.checklist[0].checked).toBe(false);

    const toggled = toggleChecklistItemInState(added, added.checklist[0].id);
    expect(toggled.checklist[0].checked).toBe(true);
  });

  it("adds questions labeled added_by_you in priority order, edits, and removes them", () => {
    const initial = runManualAnalysisPipeline("Need a website.", "Manual mode");
    const added = addQuestionInState(
      initial,
      "deliverables",
      "Should we include source files?",
    );
    const custom = added.questions.find(
      (q) => q.text === "Should we include source files?",
    );
    expect(custom).toBeDefined();
    expect(custom?.origin).toBe("added_by_you");
    expect(custom?.priorityRank).toBe(1);

    const ranks = added.questions.map((q) => q.priorityRank);
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));

    const edited = editQuestionInState(
      added,
      custom!.id,
      "Do you need editable Figma files?",
    );
    expect(
      edited.questions.find((q) => q.id === custom!.id)?.origin,
    ).toBe("edited_by_you");

    const removed = removeQuestionInState(edited, custom!.id);
    expect(
      removed.questions.some((q) => q.id === custom!.id),
    ).toBe(false);
  });
});


import { runVerifiedAnalysisPipeline } from "@/lib/analysis-pipeline";
import {
  recordQuestionAnswerInState,
  resolveConflictInState,
} from "@/lib/state-mutations";

describe("Phase 6 improvements: Answer & Update and Conflict resolution", () => {
  it("records a client answer as client_clarification in Brief and keeps original request untouched", () => {
    const request = "Need a modern bakery website quickly.";
    const initial = runVerifiedAnalysisPipeline(request, {
      points: [],
      conflicts: [],
      questions: [],
    });

    const deadlineQ = initial.questions.find((q) => q.category === "deadline");
    expect(deadlineQ).toBeDefined();

    const answered = recordQuestionAnswerInState(
      initial,
      deadlineQ!.id,
      "Launch by November 20 before holiday orders",
    );

    expect(answered.originalText).toBe(request);
    const deadlineField = answered.briefFields.find(
      (f) => f.category === "deadline",
    );
    expect(deadlineField?.value).toBe(
      "Launch by November 20 before holiday orders",
    );
    expect(deadlineField?.origin).toBe("client_clarification");
    expect(
      answered.questions.find((q) => q.id === deadlineQ!.id)?.clientAnswer,
    ).toBe("Launch by November 20 before holiday orders");
  });

  it("labels user-chosen conflict resolution 'chosen_by_you', keeps question open, and upgrades to client_clarification on answer", () => {
    const request =
      "Keep it a 1-page site. Also build separate Home, Menu, and Contact pages.";
    const initial = runVerifiedAnalysisPipeline(request, {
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
    });

    const conflict = initial.conflicts[0];
    const conflictQuestion = initial.questions.find(
      (q) => q.linkedConflictId === conflict.id,
    );
    expect(conflictQuestion).toBeDefined();

    // Unresolved -> To be confirmed
    expect(
      initial.briefFields.find((f) => f.category === "pages")?.value,
    ).toBe(TO_BE_CONFIRMED);

    // User chooses Option B -> "Chosen by you, confirm with client", question stays open
    const choseB = resolveConflictInState(initial, conflict.id, "chose_b");
    const chosenField = choseB.briefFields.find((f) => f.category === "pages");
    expect(chosenField?.value).toBe("3 pages (Home, Menu, Contact)");
    expect(chosenField?.origin).toBe("chosen_by_you");
    expect(
      choseB.questions.find((q) => q.id === conflictQuestion!.id)?.clientAnswer,
    ).toBeNull();

    // Client answers the conflict question -> upgrades to client_clarification
    const clarified = recordQuestionAnswerInState(
      choseB,
      conflictQuestion!.id,
      "Confirmed: 3 separate pages (Home, Menu, Contact)",
    );
    const clarifiedField = clarified.briefFields.find(
      (f) => f.category === "pages",
    );
    expect(clarifiedField?.value).toBe(
      "Confirmed: 3 separate pages (Home, Menu, Contact)",
    );
    expect(clarifiedField?.origin).toBe("client_clarification");
    expect(clarified.conflicts[0].resolution).toBe("client_clarification");
  });
});

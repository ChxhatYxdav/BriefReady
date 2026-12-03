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

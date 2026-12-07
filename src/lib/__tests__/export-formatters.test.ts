import { describe, expect, it } from "vitest";
import { runVerifiedAnalysisPipeline } from "@/lib/analysis-pipeline";
import {
  formatBriefExport,
  formatQuestionsExport,
} from "@/lib/export-formatters";
import {
  addChecklistItemInState,
  addQuestionInState,
  updateBriefFieldInState,
} from "@/lib/state-mutations";

describe("export-formatters", () => {
  it("formats brief, executive summary, risks, and checklist as Markdown and Plain text", () => {
    const base = runVerifiedAnalysisPipeline(
      "Build a bakery website with a Menu page.",
      {
        executiveSummary: "Boutique bakery website featuring a Menu page.",
        points: [
          {
            category: "pages",
            status: "Confirmed",
            label: "Menu page",
            value: "Menu page",
            quote: "Menu page",
            reason: "Explicitly requested.",
            dependsOnVagueWord: false,
          },
        ],
        conflicts: [],
        questions: [],
        risks: [],
        scopeCreep: [],
      },
    );

    const withEdits = addChecklistItemInState(
      updateBriefFieldInState(base, "budget", "$4,000"),
      "Favicon setup",
    );

    const markdown = formatBriefExport(withEdits, "markdown");
    expect(markdown).toContain("# Project Brief");
    expect(markdown).toContain("## Executive Summary");
    expect(markdown).toContain("- **Confirmed Pages:** Menu page");
    expect(markdown).toContain("- **Budget:** $4,000 [Edited by you]");
    expect(markdown).toContain("- **Target Deadline:** To be confirmed");
    expect(markdown).toContain("- [ ] Menu page");
    expect(markdown).toContain("- [ ] Favicon setup [Added by you]");
    expect(markdown).toContain("## Delivery Risks");
    expect(markdown).toContain("## Unresolved Questions");

    const plain = formatBriefExport(withEdits, "text");
    expect(plain).toContain("PROJECT BRIEF");
    expect(plain).toContain("EXECUTIVE SUMMARY");
    expect(plain).toContain("Confirmed Pages: Menu page");
    expect(plain).toContain("Budget: $4,000 [Edited by you]");
    expect(plain).toContain("Target Deadline: To be confirmed");
    expect(plain).toContain("[ ] Favicon setup [Added by you]");
  });

  it("formats prioritized questions as Markdown and Plain text", () => {
    const base = runVerifiedAnalysisPipeline("Need a modern website.", {
      executiveSummary: "",
      points: [],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });
    const withCustom = addQuestionInState(
      base,
      "deliverables",
      "Do you need Figma source files?",
    );

    const md = formatQuestionsExport(withCustom.questions, "markdown");
    expect(md).toContain("# Questions for Client");
    expect(md).toContain("Do you need Figma source files?");

    const plain = formatQuestionsExport(withCustom.questions, "text");
    expect(plain).toContain("Before we begin, could you please clarify");
    expect(plain).toContain("Do you need Figma source files?");
  });
});

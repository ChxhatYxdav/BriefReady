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
  it("formats brief and checklist as Markdown and Plain text with To be confirmed and provenance labels", () => {
    const base = runVerifiedAnalysisPipeline(
      "Build a bakery website with a Menu page.",
      {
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
      },
    );

    const withEdits = addChecklistItemInState(
      updateBriefFieldInState(base, "budget", "$4,000"),
      "Favicon setup",
    );

    const markdown = formatBriefExport(withEdits, "markdown");
    expect(markdown).toContain("# Project Brief");
    expect(markdown).toContain("- **Confirmed Pages:** Menu page");
    expect(markdown).toContain("- **Budget:** $4,000 [Edited by you]");
    expect(markdown).toContain("- **Timeline & Deadline:** To be confirmed");
    expect(markdown).toContain("- [ ] Menu page");
    expect(markdown).toContain("- [ ] Favicon setup [Added by you]");

    const plain = formatBriefExport(withEdits, "text");
    expect(plain).toContain("PROJECT BRIEF");
    expect(plain).toContain("Confirmed Pages: Menu page");
    expect(plain).toContain("Budget: $4,000 [Edited by you]");
    expect(plain).toContain("Timeline & Deadline: To be confirmed");
    expect(plain).toContain("[ ] Favicon setup [Added by you]");
  });

  it("formats prioritized questions as Markdown and Plain text", () => {
    const base = runVerifiedAnalysisPipeline("Need a modern website.", {
      points: [],
      conflicts: [],
      questions: [],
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

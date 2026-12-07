import { describe, expect, it } from "vitest";
import {
  runManualAnalysisPipeline,
  runVerifiedAnalysisPipeline,
} from "@/lib/analysis-pipeline";
import { generateBriefFields } from "@/lib/brief-generator";
import { CATEGORY_KEYS, TO_BE_CONFIRMED } from "@/lib/schemas";

describe("runVerifiedAnalysisPipeline", () => {
  it("discards invented quotes, tracks discarded count, and never leaks Partially Specified or Missing into the brief", () => {
    const request =
      "We need a Menu page and maybe online ordering later. Need it soon.";

    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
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
        {
          category: "features",
          status: "Partially Specified",
          label: "Online ordering",
          value: "Maybe online ordering later",
          quote: "maybe online ordering later",
          reason: "Tentative future feature.",
          dependsOnVagueWord: true,
        },
        {
          category: "budget",
          status: "Confirmed",
          label: "Budget",
          value: "$5,000 fixed",
          quote: "Our budget is $5,000 fixed",
          reason: "Model hallucinated budget.",
          dependsOnVagueWord: false,
        },
        {
          category: "deadline",
          status: "Confirmed",
          label: "Launch in 2 weeks",
          value: "2 weeks",
          quote: "Launch in two weeks",
          reason: "Model hallucinated deadline.",
          dependsOnVagueWord: false,
        },
      ],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    expect(state.discardedQuotesCount).toBe(2);

    const budgetField = state.briefFields.find((f) => f.category === "budget");
    const deadlineField = state.briefFields.find(
      (f) => f.category === "deadline",
    );
    const featuresField = state.briefFields.find(
      (f) => f.category === "features",
    );
    const pagesField = state.briefFields.find((f) => f.category === "pages");

    expect(budgetField?.value).toBe(TO_BE_CONFIRMED);
    expect(deadlineField?.value).toBe(TO_BE_CONFIRMED);
    expect(featuresField?.value).toBe(TO_BE_CONFIRMED);
    expect(pagesField?.value).toBe("Menu page");

    expect(state.checklist.map((item) => item.text)).toEqual(["Menu page"]);

    const missingCategories = state.points
      .filter((p) => p.status === "Missing")
      .map((p) => p.category);
    expect(missingCategories).toContain("budget");
    expect(missingCategories).toContain("responsibilities");
    expect(missingCategories).toContain("definition_of_done");
    for (const missingPoint of state.points.filter(
      (p) => p.status === "Missing",
    )) {
      expect(missingPoint.quote).toBeNull();
      expect(missingPoint.value).toBeNull();
    }

    expect(state.briefFields.map((f) => f.category)).toEqual([...CATEGORY_KEYS]);
  });

  it("verifies both quotes in conflicts, forces unresolved conflicts to To be confirmed, and labels user choice properly", () => {
    const request =
      "We need a 1-page landing site. Also include Home, Menu, About, Gallery, and Contact pages.";

    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [
        {
          category: "pages",
          status: "Confirmed",
          label: "1-page site",
          value: "1-page landing site",
          quote: "1-page landing site",
          reason: "Mentioned first.",
          dependsOnVagueWord: false,
        },
        {
          category: "pages",
          status: "Confirmed",
          label: "Five pages",
          value: "Home, Menu, About, Gallery, Contact",
          quote: "Home, Menu, About, Gallery, and Contact pages",
          reason: "Mentioned second.",
          dependsOnVagueWord: false,
        },
      ],
      conflicts: [
        {
          category: "pages",
          description:
            "Request asks for both a 1-page site and 5 separate pages.",
          optionA: {
            label: "1-page landing site",
            quote: "1-page landing site",
          },
          optionB: {
            label: "5 pages (Home, Menu, About, Gallery, Contact)",
            quote: "Home, Menu, About, Gallery, and Contact pages",
          },
        },
        {
          category: "budget",
          description: "Hallucinated conflict should be discarded.",
          optionA: { label: "$1k", quote: "budget is $1k" },
          optionB: { label: "$5k", quote: "budget is $5k" },
        },
      ],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    expect(state.conflicts).toHaveLength(1);
    expect(state.discardedQuotesCount).toBe(1);

    const unresolvedPages = state.briefFields.find((f) => f.category === "pages");
    expect(unresolvedPages?.value).toBe(TO_BE_CONFIRMED);
    expect(state.checklist).toHaveLength(0);

    const chosenConflicts = state.conflicts.map((c) => ({
      ...c,
      resolution: "chose_a" as const,
      resolvedValue: c.optionA.label,
    }));
    const updatedFields = generateBriefFields(state.points, chosenConflicts);
    const chosenPages = updatedFields.find((f) => f.category === "pages");
    expect(chosenPages?.value).toBe("1-page landing site");
    expect(chosenPages?.origin).toBe("chosen_by_you");
  });

  it("orders client questions by priority: scope -> deadline/budget -> content/responsibilities -> design", () => {
    const request = "Build a modern website.";
    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const ranks = state.questions.map((q) => q.priorityRank);
    const sorted = [...ranks].sort((a, b) => a - b);
    expect(ranks).toEqual(sorted);
    expect(ranks[0]).toBe(1);
  });

  it("runs manual mode deterministically and extracts labeled cues cleanly", () => {
    const request =
      "Need a modern, simple site built quickly, etc.\n- Budget: $4,000\n- Deadline: Nov 20";
    const state = runManualAnalysisPipeline(request, "API key not configured");

    expect(state.mode).toBe("manual");
    expect(state.originalText).toBe(request);
    expect(
      state.points.find((p) => p.category === "budget")?.status,
    ).toBe("Confirmed");
    expect(
      state.points.find((p) => p.category === "deadline")?.status,
    ).toBe("Confirmed");
    expect(
      state.briefFields.find((f) => f.category === "budget")?.value,
    ).toBe("$4,000");
  });
});

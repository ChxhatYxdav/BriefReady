import { describe, expect, it } from "vitest";
import { runVerifiedAnalysisPipeline } from "@/lib/analysis-pipeline";
import { findVagueTerms } from "@/lib/vague-words";

describe("vague-words whole-word matching", () => {
  it("matches configured vague terms as whole words only", () => {
    const text =
      "We want to modernize our sketch, simplify workflows, and launch ASAP and quickly, etc.";
    const matches = findVagueTerms(text).map((m) => m.matchedText);
    expect(matches).toEqual(["ASAP", "quickly", "etc"]);
  });

  it("keeps clear requirements Confirmed and adds a separate Partially Specified point for modifier vague words ('a simple contact form')", () => {
    const request = "We need a simple contact form on the website.";
    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [
        {
          category: "features",
          status: "Confirmed",
          label: "Contact form",
          value: "Contact form",
          quote: "a simple contact form",
          reason: "Client explicitly requested a contact form.",
          dependsOnVagueWord: false,
        },
      ],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const confirmedContact = state.points.find(
      (p) => p.category === "features" && p.status === "Confirmed",
    );
    expect(confirmedContact).toBeDefined();
    expect(confirmedContact?.value).toBe("Contact form");

    const separatePartialSimple = state.points.find(
      (p) =>
        p.status === "Partially Specified" &&
        p.quote?.toLowerCase() === "simple",
    );
    expect(separatePartialSimple).toBeDefined();
    expect(separatePartialSimple?.origin).toBe("vague_flag");
    expect(
      request.slice(
        separatePartialSimple!.startIndex!,
        separatePartialSimple!.endIndex!,
      ),
    ).toBe("simple");

    const featuresField = state.briefFields.find(
      (f) => f.category === "features",
    );
    expect(featuresField?.value).toBe("Contact form");
    expect(state.checklist.map((c) => c.text)).toContain("Contact form");
  });

  it("downgrades a point to Partially Specified when its meaning depends on a vague word ('launch ASAP')", () => {
    const request = "Please launch ASAP for our opening.";
    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "",
      points: [
        {
          category: "deadline",
          status: "Confirmed",
          label: "Launch ASAP",
          value: "Launch ASAP",
          quote: "launch ASAP",
          reason: "Client mentioned launch timing.",
          dependsOnVagueWord: true,
        },
      ],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const deadlinePoints = state.points.filter((p) => p.category === "deadline");
    expect(deadlinePoints).toHaveLength(1);
    expect(deadlinePoints[0].status).toBe("Partially Specified");
    expect(deadlinePoints[0].flaggedVagueTerms).toContain("ASAP");

    const deadlineField = state.briefFields.find(
      (f) => f.category === "deadline",
    );
    expect(deadlineField?.value).toBe("To be confirmed");
    expect(deadlineField?.origin).toBe("to_be_confirmed");
  });
});

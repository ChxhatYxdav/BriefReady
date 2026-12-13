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

  it("matches Roman and Devanagari Hinglish vague terms without JS \\b boundary failures", () => {
    const romanHinglish =
      "Humein website jaldi chahiye, thoda badhiya aur aasan look ho, budget lagbhag 50k aur shayad blog baad mein, wagerah.";
    const romanMatches = findVagueTerms(romanHinglish).map(
      (m) => m.matchedText,
    );
    expect(romanMatches).toEqual([
      "jaldi",
      "thoda",
      "badhiya",
      "aasan",
      "lagbhag",
      "shayad",
      "baad mein",
      "wagerah",
    ]);

    // Compound words must NOT falsely match
    expect(findVagueTerms("jaldiwali thodasa")).toEqual([]);

    const devanagariText =
      "हमें वेबसाइट जल्दी चाहिए, थोड़ा बढ़िया डिज़ाइन हो, बजट लगभग तय है, शायद ब्लॉग बाद में वगैरह।";
    const devanagariMatches = findVagueTerms(devanagariText);
    expect(devanagariMatches.map((m) => m.matchedText)).toEqual([
      "जल्दी",
      "थोड़ा",
      "बढ़िया",
      "लगभग",
      "शायद",
      "बाद में",
      "वगैरह",
    ]);

    // Exact Unicode slice indices must align cleanly with original Devanagari characters
    for (const m of devanagariMatches) {
      expect(devanagariText.slice(m.startIndex, m.endIndex)).toBe(
        m.matchedText,
      );
    }

    // Substring with additional Devanagari matra/characters must NOT falsely match
    expect(findVagueTerms("जल्दीबाज़ी और थोड़ासा")).toEqual([]);
  });

  it("keeps Hinglish Devanagari client quotes verbatim while allowing an English brief specification", () => {
    const request =
      "हमें थोड़ा simple संपर्क फ़ॉर्म चाहिए और Home, Menu पेज जल्दी बना दो।";
    const state = runVerifiedAnalysisPipeline(request, {
      executiveSummary: "Bakery website with contact form, Home, and Menu pages.",
      points: [
        {
          category: "features",
          status: "Confirmed",
          label: "Contact form",
          value: "Contact form",
          quote: "थोड़ा simple संपर्क फ़ॉर्म चाहिए",
          reason: "Client explicitly requested a contact form.",
          dependsOnVagueWord: false,
        },
        {
          category: "deadline",
          status: "Confirmed",
          label: "Urgent launch",
          value: "Launch soon",
          quote: "जल्दी बना दो",
          reason: "Only states relative urgency ('jaldi').",
          dependsOnVagueWord: true,
        },
      ],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const confirmedFeature = state.points.find(
      (p) => p.category === "features" && p.status === "Confirmed",
    );
    expect(confirmedFeature?.value).toBe("Contact form");
    expect(confirmedFeature?.quote).toBe("थोड़ा simple संपर्क फ़ॉर्म चाहिए");

    // Vague terms ("थोड़ा" and "जल्दी") are flagged as separate/downgraded Partially Specified points
    const partialQuotes = state.points
      .filter((p) => p.status === "Partially Specified")
      .map((p) => p.quote);
    expect(partialQuotes).toContain("थोड़ा");
    expect(partialQuotes).toContain("जल्दी बना दो");

    // Brief shows English confirmed value and To be confirmed for vague deadline
    expect(
      state.briefFields.find((f) => f.category === "features")?.value,
    ).toBe("Contact form");
    expect(
      state.briefFields.find((f) => f.category === "deadline")?.value,
    ).toBe("To be confirmed");
  });
});

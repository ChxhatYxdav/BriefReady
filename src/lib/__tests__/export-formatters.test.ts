import { inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { runVerifiedAnalysisPipeline } from "@/lib/analysis-pipeline";
import { generateConfirmedBriefDocxBuffer } from "@/lib/docx-export";
import {
  buildConfirmedBriefDocument,
  formatBriefExport,
  formatQuestionsExport,
} from "@/lib/export-formatters";
import { TO_BE_CONFIRMED } from "@/lib/schemas";
import {
  addChecklistItemInState,
  addQuestionInState,
  resolveConflictInState,
  updateBriefFieldInState,
  updateScopeCreepStatusInState,
} from "@/lib/state-mutations";

function extractDocxEntryXml(zipBuffer: Buffer, entryName: string): string {
  const nameBytes = Buffer.from(entryName, "utf8");
  let offset = 0;

  while (offset + 30 <= zipBuffer.length) {
    // ZIP local file header signature: 0x04034b50
    if (zipBuffer.readUInt32LE(offset) !== 0x04034b50) {
      break;
    }

    const flags = zipBuffer.readUInt16LE(offset + 6);
    const compressionMethod = zipBuffer.readUInt16LE(offset + 8);
    const compressedSize = zipBuffer.readUInt32LE(offset + 18);
    const fileNameLength = zipBuffer.readUInt16LE(offset + 26);
    const extraFieldLength = zipBuffer.readUInt16LE(offset + 28);
    const fileNameStart = offset + 30;
    const dataStart = fileNameStart + fileNameLength + extraFieldLength;

    const currentName = zipBuffer.subarray(
      fileNameStart,
      fileNameStart + fileNameLength,
    );

    if (currentName.equals(nameBytes)) {
      let dataEnd = dataStart + compressedSize;
      // Handle data descriptor (bit 3) when compressedSize is 0 in local header.
      if ((flags & 0x08) !== 0 && compressedSize === 0) {
        const nextSig = zipBuffer.indexOf(Buffer.from([0x50, 0x4b]), dataStart);
        dataEnd = nextSig === -1 ? zipBuffer.length : nextSig;
      }
      const payload = zipBuffer.subarray(dataStart, dataEnd);
      if (compressionMethod === 0) {
        return payload.toString("utf8");
      }
      if (compressionMethod === 8) {
        return inflateRawSync(payload).toString("utf8");
      }
      throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
    }

    if ((flags & 0x08) !== 0 && compressedSize === 0) {
      const nextLocalHeader = zipBuffer.indexOf(
        Buffer.from([0x50, 0x4b, 0x03, 0x04]),
        dataStart,
      );
      if (nextLocalHeader === -1) {
        break;
      }
      offset = nextLocalHeader;
    } else {
      offset = dataStart + compressedSize;
    }
  }

  throw new Error(`Entry ${entryName} not found in DOCX archive`);
}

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

  it("filters Confirmed-only content strictly, replacing Partially Specified, Missing, tentative conflicts, and unapproved scope with To be confirmed", () => {
    const request = [
      "Pages: Home, Menu, Contact.",
      "Actually only 1-page site.",
      "Features: Contact form or maybe booking calendar.",
      "Design should look modern and launch ASAP.",
      "Also add mobile app and AI chatbot.",
    ].join(" ");

    const raw = runVerifiedAnalysisPipeline(
      request,
      {
        executiveSummary:
          "Modern website launching ASAP with booking calendar and mobile app.",
        points: [
          {
            category: "pages",
            status: "Confirmed",
            label: "Pages",
            value: "Home, Menu, Contact",
            quote: "Home, Menu, Contact",
            reason: "Explicitly listed.",
            dependsOnVagueWord: false,
          },
          {
            category: "features",
            status: "Confirmed",
            label: "Contact form",
            value: "Contact form",
            quote: "Contact form",
            reason: "Explicitly listed.",
            dependsOnVagueWord: false,
          },
          {
            category: "deadline",
            status: "Confirmed",
            label: "ASAP",
            value: "Launch ASAP",
            quote: "launch ASAP",
            reason: "Urgency stated.",
            dependsOnVagueWord: true,
          },
        ],
        conflicts: [
          {
            category: "pages",
            description: "1-page site vs 3 separate pages.",
            optionA: { label: "Home, Menu, Contact", quote: "Home, Menu, Contact" },
            optionB: { label: "1-page site", quote: "1-page site" },
          },
        ],
        questions: [],
        risks: [],
        scopeCreep: [
          {
            category: "deliverables",
            title: "Native mobile app",
            description: "Build iOS & Android app",
            quote: "mobile app",
            costImplication: "High",
            deadlineImplication: "+6 weeks",
          },
          {
            category: "features",
            title: "AI chatbot",
            description: "Add automated support chat",
            quote: "AI chatbot",
            costImplication: "Medium",
            deadlineImplication: "+2 weeks",
          },
        ],
      },
      { baselineScopeText: "Website with Contact form only." },
    );

    // Tentatively resolve conflict via Option A ("chosen_by_you" - still requires client confirmation!)
    const pageConflictId = raw.conflicts.find((c) => c.category === "pages")!.id;
    let state = resolveConflictInState(raw, pageConflictId, "chose_a");
    state = updateBriefFieldInState(state, "budget", "$4,500");

    // Approve one scope creep item and defer the other
    const chatbot = state.scopeCreepItems.find((i) => i.title === "AI chatbot")!;
    const mobileApp = state.scopeCreepItems.find(
      (i) => i.title === "Native mobile app",
    )!;
    state = updateScopeCreepStatusInState(state, chatbot.id, "approved_change");
    state = updateScopeCreepStatusInState(state, mobileApp.id, "deferred");

    const doc = buildConfirmedBriefDocument(state, "2026-12-13T12:00:00.000Z");

    const byCategory = new Map(doc.fields.map((f) => [f.category, f]));
    expect(byCategory.get("budget")?.value).toBe("$4,500");
    expect(byCategory.get("budget")?.isConfirmed).toBe(true);
    expect(byCategory.get("features")?.value).toBe("Contact form");
    expect(byCategory.get("features")?.isConfirmed).toBe(true);

    // Tentative conflict choice ("chosen_by_you"), vague ("ASAP", "modern"), and Missing categories must all say "To be confirmed"
    expect(byCategory.get("pages")?.value).toBe(TO_BE_CONFIRMED);
    expect(byCategory.get("pages")?.isConfirmed).toBe(false);
    expect(byCategory.get("deadline")?.value).toBe(TO_BE_CONFIRMED);
    expect(byCategory.get("design_preferences")?.value).toBe(TO_BE_CONFIRMED);
    expect(byCategory.get("revisions")?.value).toBe(TO_BE_CONFIRMED);

    // Confirmed executive summary must NOT leak unconfirmed words like ASAP or modern from modelSummary
    expect(doc.executiveSummaryConfirmed).toBe(true);
    expect(doc.executiveSummary).toContain("Contact form");
    expect(doc.executiveSummary).toContain("$4,500");
    expect(doc.executiveSummary).not.toContain("ASAP");
    expect(doc.executiveSummary).not.toContain("modern");

    // Deliverables should exclude quote-backed "Home, Menu, Contact" from unconfirmed conflict category
    expect(doc.deliverables.map((d) => d.text)).toEqual(["Contact form"]);

    // Scope creep includes only approved_change
    expect(doc.approvedScopeChanges).toHaveLength(1);
    expect(doc.approvedScopeChanges[0].title).toBe("AI chatbot");
  });

  it("exports valid DOCX preserving Hinglish (Roman + Devanagari + ₹) Confirmed text and excluding unconfirmed text", async () => {
    const hinglishRequest = [
      "Project scope: हमारी मिठाई दुकान (bakery) के लिए multilingual storefront वेबसाइट बनाना",
      "Pages: Home, Menu (मिठाई सूची), और Contact page",
      "Budget: ₹50,000 fixed",
      "Definition of done: Client sign-off के बाद staging पर zero broken links और mobile QA",
      "Design should look modern और clean, launch जल्दी ASAP chahiye.",
      "Revisions: 2 rounds ya unlimited changes.",
    ].join("\n");

    const state = runVerifiedAnalysisPipeline(hinglishRequest, {
      executiveSummary:
        "Modern website launching ASAP with 2 rounds or unlimited changes.",
      points: [
        {
          category: "project_scope",
          status: "Confirmed",
          label: "Multilingual bakery storefront",
          value: "हमारी मिठाई दुकान (bakery) के लिए multilingual storefront वेबसाइट बनाना",
          quote:
            "हमारी मिठाई दुकान (bakery) के लिए multilingual storefront वेबसाइट बनाना",
          reason: "Explicit Hinglish project scope.",
          dependsOnVagueWord: false,
        },
        {
          category: "pages",
          status: "Confirmed",
          label: "Confirmed pages",
          value: "Home, Menu (मिठाई सूची), और Contact page",
          quote: "Home, Menu (मिठाई सूची), और Contact page",
          reason: "Explicit Hinglish pages list.",
          dependsOnVagueWord: false,
        },
        {
          category: "budget",
          status: "Confirmed",
          label: "Fixed budget",
          value: "₹50,000 fixed",
          quote: "₹50,000 fixed",
          reason: "Explicit INR budget.",
          dependsOnVagueWord: false,
        },
        {
          category: "definition_of_done",
          status: "Confirmed",
          label: "Acceptance criteria",
          value:
            "Client sign-off के बाद staging पर zero broken links और mobile QA",
          quote:
            "Client sign-off के बाद staging पर zero broken links और mobile QA",
          reason: "Explicit DoD.",
          dependsOnVagueWord: false,
        },
        {
          category: "design_preferences",
          status: "Partially Specified",
          label: "Design style",
          value: "modern और clean",
          quote: "modern और clean",
          reason: "Subjective styling.",
          dependsOnVagueWord: true,
        },
      ],
      conflicts: [
        {
          category: "revisions",
          description: "Conflicting revision counts.",
          optionA: { label: "2 rounds", quote: "2 rounds" },
          optionB: { label: "unlimited changes", quote: "unlimited changes" },
        },
      ],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const buffer = await generateConfirmedBriefDocxBuffer(
      state,
      "2026-12-13T12:00:00.000Z",
    );

    // Valid PKZIP archive signature
    expect(buffer.subarray(0, 2).toString("ascii")).toBe("PK");
    expect(buffer.length).toBeGreaterThan(2000);

    const documentXml = extractDocxEntryXml(buffer, "word/document.xml");

    // Complex-script font metadata for Devanagari shaping in Word/LibreOffice
    expect(documentXml).toContain('w:cs="Nirmala UI"');

    // Confirmed Hinglish (Devanagari + English + ₹) content preserved intact
    expect(documentXml).toContain(
      "हमारी मिठाई दुकान (bakery) के लिए multilingual storefront वेबसाइट बनाना",
    );
    expect(documentXml).toContain("Home, Menu (मिठाई सूची), और Contact page");
    expect(documentXml).toContain("₹50,000 fixed");
    expect(documentXml).toContain(
      "Client sign-off के बाद staging पर zero broken links और mobile QA",
    );

    // Unconfirmed / vague / conflicting content must NOT appear; replaced by "To be confirmed"
    expect(documentXml).not.toContain("modern और clean");
    expect(documentXml).not.toContain("ASAP");
    expect(documentXml).not.toContain("unlimited changes");
    expect(documentXml).toContain(TO_BE_CONFIRMED);
  });

  it("outputs To be confirmed everywhere when no specifications are confirmed", async () => {
    const state = runVerifiedAnalysisPipeline("Modern fast website ASAP.", {
      executiveSummary: "",
      points: [],
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    const doc = buildConfirmedBriefDocument(state, "2026-12-13T12:00:00.000Z");
    expect(doc.confirmedFieldCount).toBe(0);
    expect(doc.executiveSummary).toBe(TO_BE_CONFIRMED);
    expect(doc.executiveSummaryConfirmed).toBe(false);
    expect(doc.fields.every((f) => f.value === TO_BE_CONFIRMED)).toBe(true);
    expect(doc.deliverables).toHaveLength(0);
    expect(doc.deliverablesFallback).toBe(TO_BE_CONFIRMED);

    const buffer = await generateConfirmedBriefDocxBuffer(
      state,
      "2026-12-13T12:00:00.000Z",
    );
    const documentXml = extractDocxEntryXml(buffer, "word/document.xml");
    expect(documentXml).not.toContain("ASAP");
    expect(documentXml).not.toContain("Modern");
    expect(documentXml).toContain(TO_BE_CONFIRMED);
  });
});

import { expect, test } from "@playwright/test";
import { Document, Packer, Paragraph, TextRun } from "docx";
import { runVerifiedAnalysisPipeline } from "../src/lib/analysis-pipeline";

const SAMPLE_TEXT =
  "Hi! We need a 1-page site for our bakery, plus Menu page and Home, Menu, and Contact pages. Also include a simple contact form. Launch ASAP.";

function buildMockedVerifiedState() {
  return runVerifiedAnalysisPipeline(SAMPLE_TEXT, {
    executiveSummary:
      "Boutique bakery website with Menu page and Contact form; timeline and page count need confirmation.",
    points: [
      {
        category: "pages",
        status: "Confirmed",
        label: "Menu page",
        value: "Menu page",
        quote: "Menu page",
        reason: "Explicitly requested by the client.",
        dependsOnVagueWord: false,
      },
      {
        category: "features",
        status: "Confirmed",
        label: "Contact form",
        value: "Contact form",
        quote: "a simple contact form",
        reason: "Explicitly requested feature.",
        dependsOnVagueWord: false,
      },
      {
        category: "deadline",
        status: "Confirmed",
        label: "Launch ASAP",
        value: "Launch ASAP",
        quote: "Launch ASAP",
        reason: "Client mentioned launch urgency.",
        dependsOnVagueWord: true,
      },
      {
        category: "budget",
        status: "Confirmed",
        label: "Invented budget",
        value: "$9,000",
        quote: "Our budget is $9,000",
        reason: "Hallucinated quote that code must discard.",
        dependsOnVagueWord: false,
      },
    ],
    conflicts: [
      {
        category: "pages",
        description: "Client mentioned both a 1-page site and 3 separate pages.",
        optionA: { label: "1-page site", quote: "1-page site" },
        optionB: {
          label: "3 pages (Home, Menu, Contact)",
          quote: "Home, Menu, and Contact pages",
        },
      },
    ],
    questions: [
      {
        category: "deadline",
        question: "What is your target launch date?",
        reasonLabel: "Clarifies 'ASAP'",
      },
    ],
    risks: [],
    scopeCreep: [],
  });
}

test.describe("BriefReady End-to-End Flow", () => {
  test("paste, analyse (mocked model), trace, edit, persist on refresh, answer & copy", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          state: buildMockedVerifiedState(),
          notice: null,
        }),
      });
    });

    // 1. Input screen: paste request and submit
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: "Turn a messy request into a clear brief",
      }),
    ).toBeVisible();

    const textarea = page.getByLabel("Client message");
    await textarea.fill(SAMPLE_TEXT);
    await page.getByRole("button", { name: "Analyse" }).click();

    // 2. Review screen: verify readiness progressbar, discarded count, Conflict, Risks, and Trace
    await expect(page).toHaveURL(/\/review$/);
    await expect(
      page.getByRole("progressbar", { name: "Confirmed category readiness" }),
    ).toBeVisible();
    await expect(page.getByText("1 point was discarded")).toBeVisible();
    await expect(
      page.locator("article").getByText("Possible conflict"),
    ).toBeVisible();
    await expect(page.getByText('Vague wording: "simple"')).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Delivery Risks/i }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Trace quote for Contact form" })
      .click();
    await expect(page.locator('[data-active-trace="true"]')).toContainText(
      "a simple contact form",
    );

    // Resolve conflict with Option B -> "Chosen by you, confirm with client"
    await page
      .getByRole("button", { name: "Use B (confirm with client)" })
      .click();
    await expect(
      page.getByText("Chosen by you, confirm with client").first(),
    ).toBeVisible();

    // 3. Brief screen: verify Executive Summary, DOCX/Print export controls, edit Budget, add deliverable, reload & copy
    await page.getByRole("link", { name: "View Brief" }).click();
    await expect(page).toHaveURL(/\/brief$/);
    await expect(
      page.getByRole("heading", { name: "Executive Summary" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Export DOCX" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Print / Save PDF" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit Confirmed Pages" }),
    ).toContainText("3 pages (Home, Menu, Contact)");

    await page.getByRole("button", { name: "Edit Budget" }).click();
    const budgetInput = page.getByRole("textbox", { name: "Edit Budget" });
    await budgetInput.fill("$5,500");
    await budgetInput.press("Enter");
    await expect(
      page.getByRole("button", { name: "Edit Budget" }),
    ).toContainText("$5,500");
    await expect(page.getByText("Edited by you").first()).toBeVisible();

    await page.getByRole("button", { name: "+ Add item" }).click();
    await page.getByRole("textbox", { name: "New deliverable" }).fill("Launch QA");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(
      page.getByRole("checkbox", { name: /Launch QA/ }),
    ).toBeVisible();
    await expect(page.getByText("Added by you")).toBeVisible();

    // Verify localStorage persistence across full page reload
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit Budget" }),
    ).toContainText("$5,500");
    await expect(
      page.getByRole("checkbox", { name: /Launch QA/ }),
    ).toBeVisible();

    // Copy brief as Markdown
    await page.getByRole("button", { name: "Copy Brief" }).click();
    await expect(page.getByRole("button", { name: "Copied!" })).toBeVisible();
    const copiedBrief = await page.evaluate(() => navigator.clipboard.readText());
    expect(copiedBrief).toContain("# Project Brief");
    expect(copiedBrief).toContain("## Executive Summary");
    expect(copiedBrief).toContain("$5,500 [Edited by you]");
    expect(copiedBrief).toContain("Launch QA [Added by you]");

    // 4. Questions screen: conflict question remains open, Answer & Update resolves question, preserves history & updates Brief
    await page.getByRole("link", { name: "Questions" }).first().click();
    await expect(page).toHaveURL(/\/questions$/);
    await expect(
      page.getByRole("main").getByText("Chosen by you, confirm with client"),
    ).toBeVisible();

    const deadlineCard = page
      .getByRole("main")
      .locator("article")
      .filter({ hasText: "What is your target launch date?" });
    await deadlineCard
      .getByRole("button", { name: "Record client answer" })
      .click();
    await deadlineCard
      .getByPlaceholder("Type what the client replied...")
      .fill("December 15");
    await deadlineCard
      .getByRole("button", { name: /Save & update brief/i })
      .click();

    await expect(
      deadlineCard.getByText("Resolved", { exact: true }),
    ).toBeVisible();
    await expect(
      deadlineCard.getByText("Client clarification", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("main")
        .getByRole("heading", { name: /Conversation & Answer History/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByText("Client reply: December 15"),
    ).toBeVisible();

    // Copy questions as Plain text
    await page.getByRole("button", { name: "Copy All Questions" }).click();
    const copiedQuestions = await page.evaluate(() =>
      navigator.clipboard.readText(),
    );
    expect(copiedQuestions.length).toBeGreaterThan(0);

    // Verify updated Brief shows Client clarification and browser Back works
    await page.getByRole("link", { name: "View Brief" }).click();
    await expect(page).toHaveURL(/\/brief$/);
    await expect(
      page.getByRole("button", { name: "Edit Target Deadline" }),
    ).toContainText("December 15");
    await expect(
      page.getByRole("main").getByText("Client clarification").first(),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/questions$/);

    // Verify Change History persists across reload on Questions / Review / Brief
    await expect(
      page.getByRole("heading", { name: "Change History" }),
    ).toBeVisible();
    await expect(page.getByText("Conflict choice").first()).toBeVisible();
    await expect(page.getByText("Client answer").first()).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Change History" }),
    ).toBeVisible();
    await expect(page.getByText("$5,500").first()).toBeVisible();

    // 5. Request box stays clean after navigation/reload, Overwrite confirmation & Clear all confirmation
    await page.getByRole("link", { name: "Request" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByLabel("Client message")).toHaveValue("");

    await page
      .getByLabel("Client message")
      .fill("New client request: add a booking page.");
    await page.getByRole("button", { name: "Analyse" }).click();
    await expect(
      page.getByRole("heading", { name: "Replace your edited draft?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    // Cancel Clear all keeps data; Confirm clear all wipes draft & history
    await page.getByRole("button", { name: "Clear all" }).first().click();
    await expect(
      page.getByRole("heading", { name: "Clear all workspace data?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByLabel("Client message")).not.toHaveValue("");

    await page.getByRole("button", { name: "Clear all" }).first().click();
    await page.getByRole("button", { name: "Confirm clear all" }).click();
    await expect(page.getByLabel("Client message")).toHaveValue("");
  });

  test("renders cleanly without horizontal overflow on mobile viewports", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    await page.getByRole("button", { name: "Add attachment" }).click();
    await expect(
      page.getByRole("menu", { name: "Attachment options" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Analyse" })).toBeVisible();
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });

  test("exports Confirmed-only Hinglish DOCX and Print-Friendly View without leaking unconfirmed content", async ({
    page,
  }) => {
    const hinglishRequest = [
      "Pages: Home, Menu (मिठाई सूची), और Contact page.",
      "Budget: ₹50,000 fixed.",
      "Design modern और clean होनी चाहिए, launch जल्दी ASAP chahiye.",
    ].join("\n");

    const hinglishState = runVerifiedAnalysisPipeline(hinglishRequest, {
      executiveSummary: "Modern website launching ASAP.",
      points: [
        {
          category: "pages",
          status: "Confirmed",
          label: "Pages",
          value: "Home, Menu (मिठाई सूची), और Contact page",
          quote: "Home, Menu (मिठाई सूची), और Contact page",
          reason: "Explicitly listed.",
          dependsOnVagueWord: false,
        },
        {
          category: "budget",
          status: "Confirmed",
          label: "Budget",
          value: "₹50,000 fixed",
          quote: "₹50,000 fixed",
          reason: "Explicit budget.",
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
      conflicts: [],
      questions: [],
      risks: [],
      scopeCreep: [],
    });

    await page.route("**/api/analyze", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          state: hinglishState,
          notice: null,
        }),
      });
    });

    await page.goto("/");
    await page.getByLabel("Client message").fill(hinglishRequest);
    await page.getByRole("button", { name: "Analyse" }).click();
    await expect(page).toHaveURL(/\/review$/);

    await page.getByRole("link", { name: "View Brief" }).click();
    await expect(page).toHaveURL(/\/brief$/);

    // Download DOCX and verify archive download event completes cleanly
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export DOCX" }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe("briefready-confirmed-brief.docx");
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();

    // Open Print-Friendly View and verify Confirmed-only Hinglish content
    await page.getByRole("link", { name: "Print / Save PDF" }).click();
    await expect(page).toHaveURL(/\/brief\/print$/);

    const sheet = page.getByRole("article", {
      name: "Confirmed Project Brief Document",
    });
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Home, Menu (मिठाई सूची), और Contact page");
    await expect(sheet).toContainText("₹50,000 fixed");
    await expect(sheet).toContainText("To be confirmed");

    // Partially specified terms ("modern", "ASAP") must NOT leak into the Confirmed sheet
    const sheetText = await sheet.innerText();
    expect(sheetText).not.toContain("modern");
    expect(sheetText).not.toContain("ASAP");

    // Verify native Chromium PDF printing of the print-friendly view works cleanly
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
    });
    expect(pdfBuffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdfBuffer.length).toBeGreaterThan(5000);
  });

  test("uploads DOCX and image attachments on Request page into Client message", async ({
    page,
  }) => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              children: [
                new TextRun("Pages: Home, Pricing, Contact\nBudget: $5,000 fixed"),
              ],
            }),
          ],
        },
      ],
    });
    const docxBuffer = await Packer.toBuffer(doc);

    await page.goto("/");

    // Verify (+) button reveals attachment options on demand
    await page.getByRole("button", { name: "Add attachment" }).click();
    await expect(page.getByText("What would you like to add?")).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /PDF document/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /Word doc/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("menuitem", { name: /Screenshot or image/i }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    // 1. Real DOCX extraction via POST /api/extract-file
    const fileInput = page.getByLabel("Upload PDF, DOC, DOCX, or image");
    await fileInput.setInputFiles({
      name: "client-notes.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer: docxBuffer,
    });

    await expect(page.getByText("client-notes.docx")).toBeVisible();
    await expect(page.getByLabel("Client message")).toHaveValue(
      /Pages: Home, Pricing, Contact/,
    );

    // 2. Image upload preview + mocked /api/extract-file transcription
    await page.route("**/api/extract-file", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          fileName: "whatsapp-note.png",
          fileKind: "image",
          text: "Deadline: December 20",
          charCount: 21,
        }),
      });
    });

    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );
    await fileInput.setInputFiles({
      name: "whatsapp-note.png",
      mimeType: "image/png",
      buffer: tinyPng,
    });

    await expect(
      page.getByRole("img", { name: "Preview of whatsapp-note.png" }),
    ).toBeVisible();
    await expect(page.getByLabel("Client message")).toHaveValue(
      /Deadline: December 20/,
    );

    await page.getByRole("button", { name: "Remove uploaded file" }).click();
    await expect(page.getByText("whatsapp-note.png")).not.toBeVisible();
  });
});

import { expect, test } from "@playwright/test";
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

    // 3. Brief screen: verify Executive Summary, Export PDF button, edit Budget, add deliverable, reload & copy
    await page.getByRole("link", { name: "View Brief" }).click();
    await expect(page).toHaveURL(/\/brief$/);
    await expect(
      page.getByRole("heading", { name: "Executive Summary" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Export PDF" }),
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
    await expect(page.getByText("Launch QA")).toBeVisible();
    await expect(page.getByText("Added by you")).toBeVisible();

    // Verify localStorage persistence across full page reload
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Edit Budget" }),
    ).toContainText("$5,500");
    await expect(page.getByText("Launch QA")).toBeVisible();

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

    // 5. Overwrite confirmation dialog & Clear all on Request screen
    await page.getByRole("link", { name: "Request" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole("button", { name: "Analyse" }).click();
    await expect(
      page.getByRole("heading", { name: "Replace your edited draft?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();

    await page.getByRole("button", { name: "Clear all" }).first().click();
    await expect(page.getByLabel("Client message")).toHaveValue("");
  });

  test("renders cleanly without horizontal overflow on mobile viewports", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);
  });
});

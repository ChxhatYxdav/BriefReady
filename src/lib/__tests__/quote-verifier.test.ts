import { describe, expect, it } from "vitest";
import { verifyQuote } from "@/lib/quote-verifier";

describe("verifyQuote", () => {
  it("finds exact match and computes original character positions", () => {
    const original = "Hi! We need a Menu page and a Contact form.";
    const span = verifyQuote(original, "Menu page");
    expect(span).toEqual({
      quote: "Menu page",
      startIndex: 14,
      endIndex: 23,
    });
    expect(original.slice(span!.startIndex, span!.endIndex)).toBe("Menu page");
  });

  it("ignores whitespace, letter case, and curly quotes while mapping back to original characters", () => {
    const original =
      "Client says:\n  \u201CBuild a   Menu\tPage\u201D\nwith  \u2018Contact   Form\u2019.";
    const span = verifyQuote(original, '"build a menu page"');
    expect(span).not.toBeNull();
    expect(span!.quote).toBe("\u201CBuild a   Menu\tPage\u201D");
    expect(original.slice(span!.startIndex, span!.endIndex)).toBe(
      "\u201CBuild a   Menu\tPage\u201D",
    );

    const span2 = verifyQuote(original, "'contact form'");
    expect(span2).not.toBeNull();
    expect(span2!.quote).toBe("\u2018Contact   Form\u2019");
    expect(original.slice(span2!.startIndex, span2!.endIndex)).toBe(
      "\u2018Contact   Form\u2019",
    );
  });

  it("returns null for invented or mismatched quotes", () => {
    const original = "Build a website for our bakery with a Menu page.";
    expect(verifyQuote(original, "5 pages with Stripe checkout")).toBeNull();
    expect(verifyQuote(original, "   ")).toBeNull();
    expect(verifyQuote("", "Menu page")).toBeNull();
  });
});

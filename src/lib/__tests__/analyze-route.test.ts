import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/analyze/route";
import {
  analyzeRequestWithLlm,
  getLlmConfig,
  parseAndValidateModelJson,
} from "@/lib/llm-client";
import { checkRateLimit, resetRateLimiter } from "@/lib/rate-limit";
import { MAX_REQUEST_CHARS } from "@/lib/schemas";

describe("getLlmConfig", () => {
  it("supports local Ollama without requiring a secret API key", () => {
    const config = getLlmConfig({
      NODE_ENV: "test",
      LLM_BASE_URL: "http://localhost:11434/v1/",
      LLM_MODEL: "qwen2.5:7b-instruct",
    });
    expect(config).toEqual({
      baseUrl: "http://localhost:11434/v1",
      apiKey: "ollama",
      model: "qwen2.5:7b-instruct",
    });
  });

  it("requires LLM_API_KEY for non-local providers", () => {
    expect(
      getLlmConfig({
        NODE_ENV: "test",
        LLM_BASE_URL: "https://api.groq.com/openai/v1",
        LLM_MODEL: "llama-3.1-8b-instant",
      }),
    ).toBeNull();

    expect(
      getLlmConfig({
        NODE_ENV: "test",
        LLM_BASE_URL: "https://api.groq.com/openai/v1",
        LLM_API_KEY: "test-key",
        LLM_MODEL: "llama-3.1-8b-instant",
      }),
    ).toEqual({
      baseUrl: "https://api.groq.com/openai/v1",
      apiKey: "test-key",
      model: "llama-3.1-8b-instant",
    });
  });
});

describe("parseAndValidateModelJson resilience", () => {
  it("preserves valid items when prose wraps JSON or when one item uses a category alias or bad field", () => {
    const raw = `Here is the extracted JSON:\n\`\`\`json\n{
      "points": [
        {
          "category": "timeline",
          "status": "Confirmed",
          "label": "Launch date",
          "value": "Nov 15",
          "quote": "Nov 15",
          "reason": "Stated."
        },
        {
          "category": "invalid_weird_cat",
          "status": "Confirmed",
          "label": "Broken",
          "value": "Broken",
          "quote": "Broken",
          "reason": "Should be skipped without discarding timeline."
        },
        {
          "category": "content",
          "status": "Unclear",
          "label": "Content",
          "value": "Client copy",
          "quote": "client copy",
          "reason": "Legacy status Unclear migrates cleanly."
        }
      ]
    }\n\`\`\``;

    const parsed = parseAndValidateModelJson(raw);
    expect(parsed).not.toBeNull();
    expect(parsed!.points).toHaveLength(2);
    expect(parsed!.points[0].category).toBe("deadline");
    expect(parsed!.points[1].category).toBe("content_and_provider");
    expect(parsed!.points[1].status).toBe("Partially Specified");
  });
});

describe("analyzeRequestWithLlm", () => {
  const testConfig = {
    baseUrl: "https://example-llm.test/v1",
    apiKey: "test-key",
    model: "test-model",
  };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns verified AI mode when model returns valid schema JSON", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  points: [
                    {
                      category: "pages",
                      status: "Confirmed",
                      label: "Menu page",
                      value: "Menu page",
                      quote: "Menu page",
                      reason: "Client asked for it.",
                    },
                  ],
                  conflicts: [],
                  questions: [],
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secretRequest = "Build a modern website with a Menu page.";

    const result = await analyzeRequestWithLlm(secretRequest, {
      config: testConfig,
      fetchFn: fetchMock,
    });

    expect(result.attempts).toBe(1);
    expect(result.notice).toBeNull();
    expect(result.state.mode).toBe("ai");
    expect(result.state.originalText).toBe(secretRequest);
    expect(logSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("retries once when the first model response fails validation, then succeeds", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: "not valid json at all" } }],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    points: [
                      {
                        category: "features",
                        status: "Confirmed",
                        label: "Contact form",
                        value: "Contact form",
                        quote: "contact form",
                        reason: "Explicitly requested.",
                      },
                    ],
                    conflicts: [],
                    questions: [],
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await analyzeRequestWithLlm(
      "Need a contact form on our site.",
      { config: testConfig, fetchFn: fetchMock },
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.attempts).toBe(2);
    expect(result.state.mode).toBe("ai");
  });

  it("switches to manual mode after retrying once when model output stays invalid", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '{"points":"wrong-type"}' } }],
          }),
          { status: 200 },
        ),
      ),
    );

    const request = "Build a modern site quickly.\nBudget: $3,000";
    const result = await analyzeRequestWithLlm(request, {
      config: testConfig,
      fetchFn: fetchMock,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.attempts).toBe(2);
    expect(result.state.mode).toBe("manual");
    expect(result.state.originalText).toBe(request);
    expect(
      result.state.points.some(
        (p) => p.category === "budget" && p.status === "Confirmed",
      ),
    ).toBe(true);
  });

  it("switches to manual mode on timeout, provider rate limit, or missing config", async () => {
    const timeoutErr = new Error("Timed out");
    timeoutErr.name = "AbortError";
    const timeoutFetch = vi.fn<typeof fetch>().mockRejectedValue(timeoutErr);

    const timeoutResult = await analyzeRequestWithLlm("Build a simple site.", {
      config: testConfig,
      fetchFn: timeoutFetch,
    });
    expect(timeoutResult.state.mode).toBe("manual");
    expect(timeoutResult.notice).toContain("timed out");

    const rateLimitFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("rate limited", { status: 429 }));
    const rateLimitResult = await analyzeRequestWithLlm(
      "Build a simple site.",
      { config: testConfig, fetchFn: rateLimitFetch },
    );
    expect(rateLimitResult.state.mode).toBe("manual");
    expect(rateLimitResult.notice).toContain("rate-limited");

    const noConfigResult = await analyzeRequestWithLlm("Build a simple site.", {
      config: null,
    });
    expect(noConfigResult.state.mode).toBe("manual");
    expect(noConfigResult.notice).toContain("not configured");
  });
});

describe("POST /api/analyze route", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("rejects empty and overly long inputs with clear 400 messages", async () => {
    const emptyRes = await POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "1.2.3.4",
        },
        body: JSON.stringify({ requestText: "   " }),
      }),
    );
    expect(emptyRes.status).toBe(400);

    const longRes = await POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "1.2.3.5",
        },
        body: JSON.stringify({ requestText: "x".repeat(MAX_REQUEST_CHARS + 1) }),
      }),
    );
    expect(longRes.status).toBe(400);
  });

  it("enforces basic IP rate limiting and returns 429 with Retry-After", async () => {
    for (let i = 0; i < 15; i += 1) {
      expect(checkRateLimit("9.9.9.9").allowed).toBe(true);
    }

    const blockedRes = await POST(
      new Request("http://localhost/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "9.9.9.9",
        },
        body: JSON.stringify({ requestText: "Build a website." }),
      }),
    );

    expect(blockedRes.status).toBe(429);
    expect(blockedRes.headers.get("Retry-After")).toBeTruthy();
  });
});

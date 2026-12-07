import { analyzeRequestWithLlm } from "@/lib/llm-client";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { AnalyzeRequestInputSchema } from "@/lib/schemas";

/**
 * Server-only endpoint that validates request input, applies basic IP rate limiting,
 * calls the configured OpenAI-compatible model, and runs deterministic verification.
 * Never logs pasted request text.
 */
export async function POST(request: Request): Promise<Response> {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(clientIp);

  if (!rateLimit.allowed) {
    return Response.json(
      {
        error: `Too many analysis requests. Please wait ${rateLimit.retryAfterSeconds} seconds and try again.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request payload. Expected JSON." },
      { status: 400 },
    );
  }

  const parsedInput = AnalyzeRequestInputSchema.safeParse(body);
  if (!parsedInput.success) {
    const message =
      parsedInput.error.issues[0]?.message ??
      "Please enter a valid project request.";
    return Response.json({ error: message }, { status: 400 });
  }

  const result = await analyzeRequestWithLlm(parsedInput.data.requestText, {
    baselineScopeText: parsedInput.data.baselineScopeText,
  });

  return Response.json(
    {
      state: result.state,
      notice: result.notice,
    },
    { status: 200 },
  );
}

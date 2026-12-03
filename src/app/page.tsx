"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  FileText,
  Loader2,
  ShieldAlert,
  X,
} from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { runManualAnalysisPipeline } from "@/lib/analysis-pipeline";
import { SAMPLE_REQUESTS } from "@/lib/sample-requests";
import { BriefReadyStateSchema, MAX_REQUEST_CHARS } from "@/lib/schemas";
import { cn } from "@/lib/utils";

export default function RequestPage() {
  const router = useRouter();
  const {
    hydrated,
    state,
    draftInputText,
    setDraftInputText,
    applyNewAnalysis,
  } = useBriefReady();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [showManualFallbackOffer, setShowManualFallbackOffer] =
    React.useState(false);
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const charCount = draftInputText.length;
  const trimmedLength = draftInputText.trim().length;
  const isOverLimit = charCount > MAX_REQUEST_CHARS;

  const executeAnalysis = React.useCallback(async () => {
    const trimmed = draftInputText.trim();
    if (!trimmed) {
      setErrorMessage("Please paste a project request before analysing.");
      setShowManualFallbackOffer(false);
      textareaRef.current?.focus();
      return;
    }

    if (draftInputText.length > MAX_REQUEST_CHARS) {
      setErrorMessage(
        `Project request must be ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer (currently ${draftInputText.length.toLocaleString()}).`,
      );
      setShowManualFallbackOffer(false);
      textareaRef.current?.focus();
      return;
    }

    setErrorMessage(null);
    setShowManualFallbackOffer(false);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestText: draftInputText }),
      });

      const payload = (await response.json()) as {
        error?: string;
        state?: unknown;
        notice?: string | null;
      };

      if (!response.ok) {
        setErrorMessage(
          payload.error ?? "Analysis request failed. Please try again.",
        );
        setShowManualFallbackOffer(response.status >= 500 || response.status === 429);
        return;
      }

      const validated = BriefReadyStateSchema.safeParse(payload.state);
      if (!validated.success) {
        const fallback = runManualAnalysisPipeline(
          draftInputText,
          "Received an unexpected server response. Switched to manual mode.",
        );
        applyNewAnalysis(fallback, fallback.manualModeReason);
        router.push("/review");
        return;
      }

      applyNewAnalysis(validated.data, payload.notice ?? null);
      router.push("/review");
    } catch {
      setErrorMessage(
        "Network error while contacting BriefReady. Check your connection or switch to manual mode below.",
      );
      setShowManualFallbackOffer(true);
    } finally {
      setIsSubmitting(false);
    }
  }, [applyNewAnalysis, draftInputText, router]);

  const handleAnalyseClick = () => {
    if (
      draftInputText.trim().length > 0 &&
      draftInputText.length <= MAX_REQUEST_CHARS &&
      state.mode !== "idle" &&
      state.hasUserEdits
    ) {
      setConfirmOverwriteOpen(true);
      return;
    }
    void executeAnalysis();
  };

  const handleManualFallback = () => {
    const manualState = runManualAnalysisPipeline(
      draftInputText,
      "Started in manual mode so you can review vague-word flags and fill in points directly.",
    );
    applyNewAnalysis(manualState, manualState.manualModeReason);
    router.push("/review");
  };

  const handleLoadSample = (text: string) => {
    setDraftInputText(text);
    setErrorMessage(null);
    setShowManualFallbackOffer(false);
    textareaRef.current?.focus();
  };

  const handleClearInput = () => {
    setDraftInputText("");
    setErrorMessage(null);
    setShowManualFallbackOffer(false);
    textareaRef.current?.focus();
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-12 sm:px-8 md:py-20">
      <div className="mb-10 text-center md:text-left">
        <h1 className="font-headline text-4xl font-medium tracking-tight text-on-surface leading-[1.12] md:text-5xl">
          Turn a messy request into a clear brief
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-on-surface-variant md:text-lg">
          Paste a client email, Slack thread, or voice-to-text note below.
        </p>
      </div>

      <Card className="overflow-hidden">
        <div className="p-6 sm:p-8">
          <div className="mb-3 flex items-center justify-between gap-4">
            <label
              htmlFor="client-message"
              className="text-sm font-semibold tracking-tight text-on-surface"
            >
              Client message
            </label>
            <span
              className={cn(
                "text-xs font-medium tabular-nums",
                isOverLimit ? "font-semibold text-error" : "text-on-surface-variant",
              )}
            >
              {hydrated ? charCount.toLocaleString() : 0} /{" "}
              {MAX_REQUEST_CHARS.toLocaleString()} chars
            </span>
          </div>

          <textarea
            ref={textareaRef}
            id="client-message"
            rows={8}
            value={draftInputText}
            onChange={(e) => {
              setDraftInputText(e.target.value);
              if (errorMessage) {
                setErrorMessage(null);
              }
            }}
            placeholder="Paste your client's message here..."
            aria-invalid={Boolean(errorMessage) || isOverLimit}
            aria-describedby="request-privacy-note"
            className={cn(
              "w-full resize-y rounded-lg border bg-surface-container-lowest px-4 py-3.5 text-base leading-relaxed text-on-surface placeholder:text-outline transition-colors duration-200 focus:outline-none focus:ring-2",
              isOverLimit || errorMessage
                ? "border-error focus:border-error focus:ring-error/30"
                : "border-outline-variant/80 focus:border-primary focus:ring-primary/30",
            )}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant/50 bg-surface-container-low/70 px-6 py-4 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Samples:
            </span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample.text)}
                className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:border-primary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sample.shortLabel}</span>
              </button>
            ))}

            <span
              aria-hidden="true"
              className="mx-1 hidden h-3.5 w-px bg-outline-variant/80 sm:inline-block"
            />

            <button
              type="button"
              onClick={handleClearInput}
              disabled={!draftInputText}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:text-tertiary disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          <div className="inline-flex items-center gap-2 text-xs font-medium text-on-surface-variant">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                isOverLimit
                  ? "bg-error"
                  : trimmedLength > 0
                    ? "bg-primary"
                    : "bg-outline-variant",
              )}
            />
            <span>
              {isOverLimit
                ? "Over character limit"
                : trimmedLength > 0
                  ? "Ready to analyse"
                  : "Waiting for input"}
            </span>
          </div>
        </div>
      </Card>

      <div
        id="request-privacy-note"
        className="mt-4 flex items-start gap-3 rounded-lg border border-outline-variant/60 bg-surface-container-low/80 px-4 py-3 text-xs leading-relaxed text-on-surface-variant"
      >
        <ShieldAlert
          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
          aria-hidden="true"
        />
        <p>
          <strong className="font-semibold text-on-surface">
            Do not paste sensitive data
          </strong>{" "}
          (passwords, API keys, bank details, or private personal information).
          When you click Analyse, this text is sent to the configured model
          provider to extract draft points.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex flex-col gap-3 rounded-lg border border-error/40 bg-error-container px-4 py-3.5 text-sm text-on-error-container sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{errorMessage}</span>
          </div>
          {showManualFallbackOffer && trimmedLength > 0 && !isOverLimit && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleManualFallback}
              className="shrink-0"
            >
              Continue in Manual Mode
            </Button>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
        {hydrated && state.mode !== "idle" ? (
          <p className="text-xs text-on-surface-variant">
            You have an active draft saved locally.{" "}
            <button
              type="button"
              onClick={() => router.push("/review")}
              className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
            >
              Return to Review
            </button>
          </p>
        ) : (
          <span />
        )}

        <Button
          type="button"
          size="lg"
          disabled={isSubmitting}
          onClick={handleAnalyseClick}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Analysing…</span>
            </>
          ) : (
            <>
              <span>Analyse</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </div>

      <Dialog
        open={confirmOverwriteOpen}
        onOpenChange={setConfirmOverwriteOpen}
      >
        <DialogContent>
          <DialogTitle>Replace your edited draft?</DialogTitle>
          <DialogDescription>
            You have edits in your current Review, Brief, or Questions. Running a
            new analysis will replace them with the new extraction.
          </DialogDescription>
          <div className="mt-6 flex justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmOverwriteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => {
                setConfirmOverwriteOpen(false);
                void executeAnalysis();
              }}
            >
              Replace &amp; Analyse
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

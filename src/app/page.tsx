"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  GitCompareArrows,
  Image as ImageIcon,
  Loader2,
  Plus,
  ShieldAlert,
  Sparkles,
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
    baselineScopeText,
    setDraftInputText,
    setBaselineScopeText,
    applyNewAnalysis,
  } = useBriefReady();

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [showManualFallbackOffer, setShowManualFallbackOffer] =
    React.useState(false);
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = React.useState(false);
  const [showScopeCompare, setShowScopeCompare] = React.useState(false);
  const [isDraggingFile, setIsDraggingFile] = React.useState(false);
  const [isExtractingFile, setIsExtractingFile] = React.useState(false);
  const [plusMenuOpen, setPlusMenuOpen] = React.useState(false);
  const [attachedFile, setAttachedFile] = React.useState<{
    name: string;
    kind: "pdf" | "docx" | "doc" | "image";
    sizeBytes: number;
    extractedChars: number | null;
    previewUrl: string | null;
  } | null>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const plusMenuContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    return () => {
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
    };
  }, [attachedFile]);

  React.useEffect(() => {
    if (!plusMenuOpen) {
      return;
    }
    const handlePointerDown = (event: MouseEvent) => {
      if (
        plusMenuContainerRef.current &&
        !plusMenuContainerRef.current.contains(event.target as Node)
      ) {
        setPlusMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPlusMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [plusMenuOpen]);

  const charCount = draftInputText.length;
  const trimmedLength = draftInputText.trim().length;
  const isOverLimit = charCount > MAX_REQUEST_CHARS;
  const isBaselineOverLimit = baselineScopeText.length > MAX_REQUEST_CHARS;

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

    if (baselineScopeText.length > MAX_REQUEST_CHARS) {
      setErrorMessage(
        `Agreed scope baseline must be ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
      );
      setShowManualFallbackOffer(false);
      return;
    }

    setErrorMessage(null);
    setShowManualFallbackOffer(false);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestText: draftInputText,
          baselineScopeText,
        }),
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
        setShowManualFallbackOffer(
          response.status >= 500 || response.status === 429,
        );
        return;
      }

      const validated = BriefReadyStateSchema.safeParse(payload.state);
      if (!validated.success) {
        const fallback = runManualAnalysisPipeline(
          draftInputText,
          "Received an unexpected server response. Switched to manual mode.",
          { baselineScopeText },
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
  }, [applyNewAnalysis, baselineScopeText, draftInputText, router]);

  const handleAnalyseClick = () => {
    if (
      draftInputText.trim().length > 0 &&
      draftInputText.length <= MAX_REQUEST_CHARS &&
      !isBaselineOverLimit &&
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
      "Started in manual mode so you can review extracted cues, vague-word flags, and fill in points directly.",
      { baselineScopeText },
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

  const handleLoadScopeCreepDemo = () => {
    setShowScopeCompare(true);
    setBaselineScopeText(
      "Approved Scope: Home, Menu, and Contact pages with a basic contact form. Budget $3,500, deadline November 15.",
    );
    setDraftInputText(
      "Hi! Quick update before launch: can we also add an online catering booking portal, a blog page, and Stripe deposit payments? Let us know if that fits the November 15 launch.",
    );
    setErrorMessage(null);
  };

  const handleClearInput = () => {
    setDraftInputText("");
    setErrorMessage(null);
    setShowManualFallbackOffer(false);
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    textareaRef.current?.focus();
  };

  const handleRemoveAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const processUploadedFile = async (file: File) => {
    setErrorMessage(null);
    setShowManualFallbackOffer(false);

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage("Uploaded file exceeds the 5 MB size limit.");
      return;
    }

    const lower = file.name.toLowerCase();
    const isImage =
      file.type.startsWith("image/") ||
      /\.(png|jpe?g|webp|gif)$/.test(lower);
    const kindGuess: "pdf" | "docx" | "doc" | "image" = isImage
      ? "image"
      : lower.endsWith(".docx")
        ? "docx"
        : lower.endsWith(".doc")
          ? "doc"
          : "pdf";

    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }

    const nextPreviewUrl = isImage ? URL.createObjectURL(file) : null;
    setAttachedFile({
      name: file.name,
      kind: kindGuess,
      sizeBytes: file.size,
      extractedChars: null,
      previewUrl: nextPreviewUrl,
    });
    setIsExtractingFile(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/extract-file", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as {
        error?: string;
        text?: string;
        fileKind?: "pdf" | "docx" | "doc" | "image";
        charCount?: number;
      };

      if (!response.ok || typeof payload.text !== "string") {
        setErrorMessage(
          payload.error ?? "Could not extract text from the uploaded file.",
        );
        return;
      }

      const extracted = payload.text;
      setAttachedFile((prev) =>
        prev
          ? {
              ...prev,
              kind: payload.fileKind ?? prev.kind,
              extractedChars: payload.charCount ?? extracted.length,
            }
          : prev,
      );

      const currentTrimmed = draftInputText.trim();
      const nextText = currentTrimmed
        ? `${draftInputText.trimEnd()}\n\n${extracted}`
        : extracted;
      setDraftInputText(nextText);
      textareaRef.current?.focus();
    } catch {
      setErrorMessage(
        "Failed to upload or read the selected file. Please check your connection or paste the text directly.",
      );
    } finally {
      setIsExtractingFile(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  const triggerFilePicker = (acceptValue: string) => {
    setPlusMenuOpen(false);
    const input = fileInputRef.current;
    if (!input) {
      return;
    }
    input.accept = acceptValue;
    input.value = "";
    input.click();
  };

  const handleFileDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processUploadedFile(file);
    }
  };

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-5 sm:px-8 md:py-10">
      <div className="mb-6 md:mb-8">
        <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-primary-fixed px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Step 1 · Intake
        </span>
        <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface leading-[1.12] sm:text-4xl md:text-5xl mb-2.5">
          Turn a messy request into a{" "}
          <span className="bg-gradient-to-r from-primary via-primary-container to-secondary bg-clip-text text-transparent">
            clear brief
          </span>
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-on-surface-variant sm:text-base md:text-lg">
          Paste a client email, Slack thread, or attach a PDF, DOC, or image
          below.
        </p>
      </div>

      <Card className="overflow-visible transition-all duration-200">
        <div className="p-4 sm:p-6 md:p-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="client-message"
              className="text-sm font-semibold tracking-tight text-on-surface"
            >
              Client message
            </label>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                isOverLimit
                  ? "bg-error-container text-on-error-container"
                  : "bg-primary-fixed text-primary",
              )}
            >
              {hydrated ? charCount.toLocaleString() : 0} /{" "}
              {MAX_REQUEST_CHARS.toLocaleString()} chars
            </span>
          </div>

          {/* Unified Client Message Composer: textarea + attached preview + bottom-left (+) & bottom-right Analyse */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleFileDrop}
            className={cn(
              "relative rounded-2xl border transition-all duration-200",
              isDraggingFile
                ? "border-primary bg-primary-fixed/25 ring-2 ring-primary/25"
                : isOverLimit || errorMessage
                  ? "border-error bg-error-container/15 focus-within:ring-2 focus-within:ring-error/25"
                  : "border-outline-variant/80 bg-surface-container-low/60 focus-within:border-primary focus-within:bg-surface-container-lowest focus-within:ring-2 focus-within:ring-primary/20",
            )}
          >
            <input
              ref={fileInputRef}
              id="client-file-upload"
              type="file"
              aria-label="Upload PDF, DOC, DOCX, or image"
              accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg,image/webp,image/gif"
              onChange={handleFileInputChange}
              disabled={isExtractingFile}
              className="sr-only"
            />

            {attachedFile && (
              <div className="mx-3 mt-3 flex items-center justify-between gap-2.5 rounded-xl border border-outline-variant/70 bg-surface-container-lowest px-3 py-2 sm:mx-4 sm:mt-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  {attachedFile.previewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={attachedFile.previewUrl}
                      alt={`Preview of ${attachedFile.name}`}
                      className="h-10 w-10 shrink-0 rounded-lg border border-outline-variant/60 object-cover"
                    />
                  ) : (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-fixed/60 text-primary">
                      {attachedFile.kind === "image" ? (
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="max-w-[160px] truncate text-xs font-semibold text-on-surface sm:max-w-xs">
                        {attachedFile.name}
                      </span>
                      <span className="rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-bold uppercase text-on-surface-variant">
                        {attachedFile.kind}
                      </span>
                      <span className="text-[11px] text-on-surface-variant">
                        {(attachedFile.sizeBytes / 1024).toFixed(1)} KB
                      </span>
                    </div>

                    {isExtractingFile ? (
                      <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-primary">
                        <Loader2
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Reading file…</span>
                      </p>
                    ) : (
                      attachedFile.extractedChars !== null && (
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-tertiary">
                          <CheckCircle2
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {attachedFile.extractedChars.toLocaleString()} chars
                            extracted
                          </span>
                        </p>
                      )
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Remove uploaded file"
                  onClick={handleRemoveAttachment}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-error-container/40 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <textarea
              ref={textareaRef}
              id="client-message"
              rows={6}
              value={draftInputText}
              onChange={(e) => {
                setDraftInputText(e.target.value);
                if (errorMessage) {
                  setErrorMessage(null);
                }
              }}
              placeholder="Paste your client's message here, or tap + to attach a PDF, DOC, or image..."
              aria-invalid={Boolean(errorMessage) || isOverLimit}
              aria-describedby="request-privacy-note"
              className="w-full resize-y bg-transparent px-4 pt-3.5 pb-2 text-base leading-relaxed text-on-surface placeholder:text-outline focus:outline-none sm:px-5 sm:pt-4"
            />

            {/* Composer Bottom Bar: (+) on left-bottom, elevated Analyse CTA on right-bottom */}
            <div className="flex items-center justify-between gap-3 px-3 pb-3 pt-1.5 sm:px-4 sm:pb-4">
              <div ref={plusMenuContainerRef} className="relative flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Add attachment"
                  aria-haspopup="menu"
                  aria-expanded={plusMenuOpen}
                  disabled={isExtractingFile}
                  onClick={() => setPlusMenuOpen((prev) => !prev)}
                  className={cn(
                    "inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer disabled:pointer-events-none disabled:opacity-50",
                    plusMenuOpen
                      ? "border-primary bg-primary text-on-primary shadow-sm"
                      : "border-outline-variant/80 bg-surface-container-lowest text-on-surface hover:border-primary hover:bg-primary-fixed/40 hover:text-primary shadow-xs",
                  )}
                >
                  <Plus
                    className={cn(
                      "h-5 w-5 transition-transform duration-150",
                      plusMenuOpen && "rotate-45",
                    )}
                    aria-hidden="true"
                  />
                </button>

                <span className="hidden text-xs text-on-surface-variant sm:inline">
                  {isExtractingFile
                    ? "Extracting text…"
                    : "Attach PDF, DOC, or image"}
                </span>

                {plusMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Attachment options"
                    className="absolute bottom-full left-0 z-40 mb-2.5 w-64 max-w-[calc(100vw-3rem)] rounded-2xl border border-outline-variant/80 bg-surface-container-lowest p-2 shadow-xl"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                      What would you like to add?
                    </p>
                    <div className="space-y-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => triggerFilePicker(".pdf,application/pdf")}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-secondary">
                          <FileText className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block font-semibold">PDF document</span>
                          <span className="block text-[11px] text-on-surface-variant">
                            Extract text from .pdf
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          triggerFilePicker(
                            ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                          )
                        }
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-fixed text-primary">
                          <FileSpreadsheet
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </span>
                        <span>
                          <span className="block font-semibold">
                            Word doc (.doc / .docx)
                          </span>
                          <span className="block text-[11px] text-on-surface-variant">
                            Read client brief files
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() =>
                          triggerFilePicker(
                            "image/png,image/jpeg,image/webp,image/gif",
                          )
                        }
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-on-surface transition-colors hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tertiary-fixed/70 text-tertiary">
                          <ImageIcon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block font-semibold">
                            Screenshot or image
                          </span>
                          <span className="block text-[11px] text-on-surface-variant">
                            PNG, JPG, WEBP, GIF
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="button"
                size="default"
                disabled={isSubmitting || isExtractingFile}
                onClick={handleAnalyseClick}
                className="min-h-[42px] rounded-xl px-5 shadow-md hover:shadow-lg"
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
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
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-outline-variant/50 bg-surface-container-low px-6 py-4 md:px-8">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
              Samples:
            </span>
            {SAMPLE_REQUESTS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => handleLoadSample(sample.text)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant/70 bg-surface-container-lowest px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:border-primary hover:bg-primary-fixed/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sample.shortLabel}</span>
              </button>
            ))}

            <span
              aria-hidden="true"
              className="mx-1 hidden h-3.5 w-px bg-outline-variant sm:inline-block"
            />

            <button
              type="button"
              onClick={handleClearInput}
              disabled={!draftInputText}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-on-surface-variant transition-colors hover:text-secondary disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
              isOverLimit
                ? "bg-error-container text-on-error-container"
                : trimmedLength > 0
                  ? "bg-tertiary-fixed/60 text-tertiary"
                  : "bg-surface-container-high text-on-surface-variant",
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                isOverLimit
                  ? "bg-error"
                  : trimmedLength > 0
                    ? "bg-tertiary"
                    : "bg-outline",
              )}
            />
            <span>
              {isOverLimit
                ? "Over character limit"
                : trimmedLength > 0
                  ? "Ready to extract"
                  : "Waiting for input"}
            </span>
          </div>
        </div>
      </Card>

      <div className="mt-4">
        <button
          type="button"
          onClick={() => setShowScopeCompare((prev) => !prev)}
          aria-expanded={showScopeCompare || baselineScopeText.trim().length > 0}
          className="inline-flex items-center gap-2 rounded-lg px-1 py-1 text-xs font-semibold text-on-surface-variant transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
        >
          <GitCompareArrows
            className="h-3.5 w-3.5 text-primary"
            aria-hidden="true"
          />
          <span>
            Optional: Compare against original agreed scope (Scope Creep Check)
          </span>
          {showScopeCompare ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {(showScopeCompare || baselineScopeText.trim().length > 0) && (
          <Card className="mt-3 p-5 sm:p-6">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="baseline-scope"
                className="text-xs font-semibold text-on-surface"
              >
                Previously agreed scope (optional)
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleLoadScopeCreepDemo}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  Load scope-creep example
                </button>
                {baselineScopeText && (
                  <button
                    type="button"
                    onClick={() => setBaselineScopeText("")}
                    className="text-xs font-medium text-on-surface-variant hover:text-secondary cursor-pointer"
                  >
                    Clear baseline
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="baseline-scope"
              rows={3}
              value={baselineScopeText}
              onChange={(e) => setBaselineScopeText(e.target.value)}
              placeholder="Paste the originally approved brief or contract scope to detect new additions and cost/deadline impacts..."
              className="w-full resize-y rounded-lg border border-outline-variant/80 bg-surface-container-low/60 px-3.5 py-2.5 text-sm leading-relaxed text-on-surface placeholder:text-outline focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </Card>
        )}
      </div>

      <div
        id="request-privacy-note"
        className="mt-4 flex items-start gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-low px-4 py-3 text-xs leading-relaxed text-on-surface-variant"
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
          className="mt-4 flex flex-col gap-3 rounded-xl border border-error/40 bg-error-container px-4 py-3.5 text-sm text-on-error-container sm:flex-row sm:items-center sm:justify-between"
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

      {hydrated && state.mode !== "idle" && (
        <div className="mt-5 flex items-center justify-between rounded-xl border border-primary/20 bg-primary-fixed/25 px-4 py-3 text-xs text-on-surface">
          <span>You have an active draft saved locally.</span>
          <button
            type="button"
            onClick={() => router.push("/review")}
            className="font-semibold text-primary underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
          >
            Return to Review →
          </button>
        </div>
      )}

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

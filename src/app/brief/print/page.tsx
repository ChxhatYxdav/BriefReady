"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Check, FileText, Info, Printer } from "lucide-react";
import { useBriefReady } from "@/components/BriefReadyProvider";
import { ConfirmedBriefSheet } from "@/components/ConfirmedBriefSheet";
import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";
import { Button } from "@/components/ui/button";
import { downloadConfirmedBriefDocx } from "@/lib/docx-export";
import { buildConfirmedBriefDocument } from "@/lib/export-formatters";

export default function BriefPrintPage() {
  const { hydrated, state } = useBriefReady();
  const [downloadingDocx, setDownloadingDocx] = React.useState(false);
  const [docxDownloaded, setDocxDownloaded] = React.useState(false);
  const [docxError, setDocxError] = React.useState<string | null>(null);

  if (!hydrated) {
    return (
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-8 md:px-10 md:py-12">
        <p className="text-sm text-on-surface-variant">
          Loading print-friendly brief…
        </p>
      </main>
    );
  }

  if (state.mode === "idle") {
    return (
      <EmptyAnalysisState
        heading="No project brief to print yet"
        description="Start by pasting a client message on the Request screen. BriefReady builds a print-friendly Confirmed brief once requirements are analysed."
      />
    );
  }

  const confirmedDoc = buildConfirmedBriefDocument(state);

  const handleExportDocx = async () => {
    setDocxError(null);
    setDownloadingDocx(true);
    try {
      await downloadConfirmedBriefDocx(state);
      setDocxDownloaded(true);
      setTimeout(() => setDocxDownloaded(false), 2500);
    } catch {
      setDocxError("Could not generate the DOCX file. Please try again.");
    } finally {
      setDownloadingDocx(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 md:px-10 md:py-10 print:p-0">
      <div className="no-print mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="secondary" asChild>
            <Link href="/brief">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back to Brief</span>
            </Link>
          </Button>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleExportDocx}
              disabled={downloadingDocx}
            >
              {docxDownloaded ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>DOCX Downloaded</span>
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {downloadingDocx ? "Generating DOCX…" : "Export DOCX"}
                  </span>
                </>
              )}
            </Button>

            <Button type="button" onClick={handlePrint}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </Button>
          </div>
        </div>

        {docxError && (
          <p
            role="alert"
            className="rounded-lg border border-secondary/40 bg-secondary-fixed px-4 py-2 text-xs font-medium text-on-secondary-fixed"
          >
            {docxError}
          </p>
        )}

        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-outline-variant/80 bg-surface-container-low px-4 py-3 text-xs leading-relaxed text-on-surface-variant"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary"
            aria-hidden="true"
          />
          <p>
            <strong className="text-on-surface">Confirmed content only:</strong>{" "}
            Unconfirmed, partially specified, or conflicting items appear as{" "}
            <strong className="text-on-surface">To be confirmed</strong>, and
            open questions/risks are excluded.{" "}
            <strong className="text-on-surface">Print / Save as PDF</strong>{" "}
            uses your browser&apos;s native print engine rather than a
            client-side JS PDF library so mixed English &amp; Devanagari
            (Hinglish) text and currency symbols render accurately. Use{" "}
            <strong className="text-on-surface">Export DOCX</strong> for an
            editable Word/Google Docs copy.
          </p>
        </div>
      </div>

      <ConfirmedBriefSheet doc={confirmedDoc} />
    </main>
  );
}

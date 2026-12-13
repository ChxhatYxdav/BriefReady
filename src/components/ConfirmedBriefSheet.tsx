import { CheckSquare, Square } from "lucide-react";
import type { ConfirmedBriefDocument } from "@/lib/export-formatters";
import { TO_BE_CONFIRMED } from "@/lib/schemas";

function formatDisplayDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) {
    return iso;
  }
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Print-friendly Confirmed Project Brief document sheet.
 * Renders strictly Confirmed requirements and marks everything else "To be confirmed".
 */
export function ConfirmedBriefSheet({ doc }: { doc: ConfirmedBriefDocument }) {
  return (
    <article
      aria-label="Confirmed Project Brief Document"
      className="mx-auto w-full max-w-4xl rounded-xl border border-outline-variant/80 bg-white p-6 text-on-surface shadow-sm sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:shadow-none"
    >
      <header className="mb-8 border-b border-outline-variant pb-5">
        <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">
          BriefReady · Confirmed Scope Document
        </p>
        <h1 className="font-headline text-3xl font-bold tracking-tight text-on-surface">
          {doc.title}
        </h1>
        <p className="mt-2 text-sm text-on-surface-variant">
          Confirmed requirements only ({doc.confirmedFieldCount} of{" "}
          {doc.totalFieldCount} specifications confirmed) · Generated{" "}
          {formatDisplayDate(doc.exportedAtIso)}
        </p>
      </header>

      <section className="mb-8 break-inside-avoid">
        <h2 className="mb-2 border-b border-outline-variant/60 pb-1.5 font-headline text-lg font-bold text-primary">
          Executive Summary
        </h2>
        {doc.executiveSummaryConfirmed ? (
          <p className="text-sm leading-relaxed text-on-surface sm:text-base">
            {doc.executiveSummary}
          </p>
        ) : (
          <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold italic text-amber-900">
            {TO_BE_CONFIRMED}
          </p>
        )}
      </section>

      <section className="mb-8">
        <h2 className="mb-3 border-b border-outline-variant/60 pb-1.5 font-headline text-lg font-bold text-primary">
          Project Specifications
        </h2>
        <div className="overflow-hidden rounded-lg border border-outline-variant/80">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="bg-surface-container-low text-xs font-bold uppercase tracking-wider text-on-surface">
                <th className="w-1/3 border-b border-r border-outline-variant/80 px-4 py-2.5">
                  Category
                </th>
                <th className="w-2/3 border-b border-outline-variant/80 px-4 py-2.5">
                  Confirmed Specification
                </th>
              </tr>
            </thead>
            <tbody>
              {doc.fields.map((field) => (
                <tr
                  key={field.category}
                  className="break-inside-avoid border-b border-outline-variant/60 last:border-b-0"
                >
                  <td className="border-r border-outline-variant/60 px-4 py-3 align-top font-semibold text-on-surface">
                    {field.label}
                  </td>
                  <td className="px-4 py-3 align-top">
                    {field.isConfirmed ? (
                      <span className="text-on-surface">{field.value}</span>
                    ) : (
                      <span className="inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold italic text-amber-900">
                        {field.value}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mb-8 break-inside-avoid">
        <h2 className="mb-3 border-b border-outline-variant/60 pb-1.5 font-headline text-lg font-bold text-primary">
          Confirmed Deliverables
        </h2>
        {doc.deliverables.length === 0 ? (
          <p className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold italic text-amber-900">
            {doc.deliverablesFallback ?? TO_BE_CONFIRMED}
          </p>
        ) : (
          <ul className="space-y-2">
            {doc.deliverables.map((item) => (
              <li
                key={item.id}
                className="flex items-start gap-2.5 text-sm text-on-surface"
              >
                {item.checked ? (
                  <CheckSquare
                    className="mt-0.5 h-4 w-4 shrink-0 text-tertiary"
                    aria-hidden="true"
                  />
                ) : (
                  <Square
                    className="mt-0.5 h-4 w-4 shrink-0 text-outline"
                    aria-hidden="true"
                  />
                )}
                <span>{item.text}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {doc.approvedScopeChanges.length > 0 && (
        <section className="break-inside-avoid">
          <h2 className="mb-3 border-b border-outline-variant/60 pb-1.5 font-headline text-lg font-bold text-primary">
            Approved Scope Changes
          </h2>
          <ul className="space-y-2.5 text-sm text-on-surface">
            {doc.approvedScopeChanges.map((change) => (
              <li
                key={change.id}
                className="rounded-lg border border-outline-variant/70 bg-surface-container-low/50 p-3"
              >
                <p className="font-semibold">
                  [{change.categoryLabel}] {change.title}
                </p>
                <p className="mt-0.5 text-on-surface-variant">
                  {change.description}
                </p>
                <p className="mt-1 text-xs text-on-surface-variant">
                  Cost: {change.costImplication} · Timeline:{" "}
                  {change.deadlineImplication}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

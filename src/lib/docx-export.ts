import {
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import {
  buildConfirmedBriefDocument,
  type ConfirmedBriefDocument,
} from "@/lib/export-formatters";
import type { BriefReadyState } from "@/lib/schemas";

const DOC_FONT = {
  ascii: "Calibri",
  hAnsi: "Calibri",
  cs: "Nirmala UI",
  eastAsia: "Calibri",
} as const;

const COLOR_TEXT = "0B1C30";
const COLOR_MUTED = "464555";
const COLOR_PRIMARY = "3525CD";
const COLOR_TBC = "92400E";
const COLOR_BORDER = "C7C4D8";
const COLOR_HEADER_BG = "EFF4FF";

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

function buildSectionHeading(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 320, after: 120 },
    border: {
      bottom: {
        color: COLOR_BORDER,
        space: 4,
        style: BorderStyle.SINGLE,
        size: 6,
      },
    },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 26, // 13pt
        color: COLOR_PRIMARY,
        font: DOC_FONT,
      }),
    ],
  });
}

function buildSpecificationsTable(docData: ConfirmedBriefDocument): Table {
  const tableBorder = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: COLOR_BORDER,
  } as const;

  const headerRow = new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        width: { size: 34, type: WidthType.PERCENTAGE },
        shading: { fill: COLOR_HEADER_BG, type: ShadingType.CLEAR },
        margins: { top: 100, bottom: 100, left: 140, right: 140 },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Category",
                bold: true,
                size: 20,
                color: COLOR_TEXT,
                font: DOC_FONT,
              }),
            ],
          }),
        ],
      }),
      new TableCell({
        width: { size: 66, type: WidthType.PERCENTAGE },
        shading: { fill: COLOR_HEADER_BG, type: ShadingType.CLEAR },
        margins: { top: 100, bottom: 100, left: 140, right: 140 },
        children: [
          new Paragraph({
            children: [
              new TextRun({
                text: "Confirmed Specification",
                bold: true,
                size: 20,
                color: COLOR_TEXT,
                font: DOC_FONT,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const bodyRows = docData.fields.map(
    (field) =>
      new TableRow({
        children: [
          new TableCell({
            width: { size: 34, type: WidthType.PERCENTAGE },
            margins: { top: 100, bottom: 100, left: 140, right: 140 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: field.label,
                    bold: true,
                    size: 20,
                    color: COLOR_TEXT,
                    font: DOC_FONT,
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: 66, type: WidthType.PERCENTAGE },
            margins: { top: 100, bottom: 100, left: 140, right: 140 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: field.value,
                    italics: !field.isConfirmed,
                    size: 21,
                    color: field.isConfirmed ? COLOR_TEXT : COLOR_TBC,
                    font: DOC_FONT,
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: tableBorder,
      bottom: tableBorder,
      left: tableBorder,
      right: tableBorder,
      insideHorizontal: tableBorder,
      insideVertical: tableBorder,
    },
    rows: [headerRow, ...bodyRows],
  });
}

/**
 * Builds an OOXML Document (.docx) containing strictly Confirmed brief content,
 * outputting "To be confirmed" for all unconfirmed or unresolved sections.
 * Supports Unicode / Hinglish / Devanagari text cleanly via UTF-8 OOXML and cs font mapping.
 */
export function buildConfirmedBriefDocx(
  state: BriefReadyState,
  exportedAtIso?: string,
): Document {
  const docData = buildConfirmedBriefDocument(state, exportedAtIso);

  const children: Array<Paragraph | Table> = [
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { after: 80 },
      children: [
        new TextRun({
          text: docData.title,
          bold: true,
          size: 40, // 20pt
          color: COLOR_TEXT,
          font: DOC_FONT,
        }),
      ],
    }),
    new Paragraph({
      spacing: { after: 200 },
      children: [
        new TextRun({
          text: `Confirmed Requirements Only · ${docData.confirmedFieldCount} of ${docData.totalFieldCount} specifications confirmed · ${formatDisplayDate(docData.exportedAtIso)}`,
          size: 20,
          color: COLOR_MUTED,
          font: DOC_FONT,
        }),
      ],
    }),

    buildSectionHeading("Executive Summary"),
    new Paragraph({
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: docData.executiveSummary,
          italics: !docData.executiveSummaryConfirmed,
          size: 22,
          color: docData.executiveSummaryConfirmed ? COLOR_TEXT : COLOR_TBC,
          font: DOC_FONT,
        }),
      ],
    }),

    buildSectionHeading("Project Specifications"),
    buildSpecificationsTable(docData),

    buildSectionHeading("Confirmed Deliverables"),
  ];

  if (docData.deliverables.length === 0) {
    children.push(
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: docData.deliverablesFallback ?? "To be confirmed",
            italics: true,
            size: 22,
            color: COLOR_TBC,
            font: DOC_FONT,
          }),
        ],
      }),
    );
  } else {
    for (const item of docData.deliverables) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({
              text: `${item.checked ? "[x]" : "[ ]"} ${item.text}`,
              size: 22,
              color: COLOR_TEXT,
              font: DOC_FONT,
            }),
          ],
        }),
      );
    }
  }

  if (docData.approvedScopeChanges.length > 0) {
    children.push(buildSectionHeading("Approved Scope Changes"));
    for (const change of docData.approvedScopeChanges) {
      children.push(
        new Paragraph({
          spacing: { after: 100 },
          children: [
            new TextRun({
              text: `[${change.categoryLabel}] ${change.title}: `,
              bold: true,
              size: 21,
              color: COLOR_TEXT,
              font: DOC_FONT,
            }),
            new TextRun({
              text: `${change.description} (Cost: ${change.costImplication}; Timeline: ${change.deadlineImplication})`,
              size: 21,
              color: COLOR_TEXT,
              font: DOC_FONT,
            }),
          ],
        }),
      );
    }
  }

  return new Document({
    creator: "BriefReady",
    title: "Confirmed Project Brief",
    description:
      "Structured project brief containing strictly confirmed client requirements.",
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1000,
              right: 1050,
              bottom: 1000,
              left: 1050,
            },
          },
        },
        children,
      },
    ],
  });
}

/** Generates a DOCX Blob suitable for browser downloads. */
export async function generateConfirmedBriefDocxBlob(
  state: BriefReadyState,
  exportedAtIso?: string,
): Promise<Blob> {
  const doc = buildConfirmedBriefDocx(state, exportedAtIso);
  return Packer.toBlob(doc);
}

/** Generates a DOCX Buffer suitable for Node tests and verification. */
export async function generateConfirmedBriefDocxBuffer(
  state: BriefReadyState,
  exportedAtIso?: string,
): Promise<Buffer> {
  const doc = buildConfirmedBriefDocx(state, exportedAtIso);
  return Packer.toBuffer(doc);
}

/** Triggers a browser download of the Confirmed-only `.docx` file. */
export async function downloadConfirmedBriefDocx(
  state: BriefReadyState,
  filename = "briefready-confirmed-brief.docx",
): Promise<void> {
  const blob = await generateConfirmedBriefDocxBlob(state);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

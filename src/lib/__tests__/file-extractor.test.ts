import { Document, Packer, Paragraph, TextRun } from "docx";
import { describe, expect, it } from "vitest";
import {
  detectUploadedFileKind,
  extractUploadedFileText,
  FileExtractionError,
  MAX_UPLOAD_BYTES,
} from "@/lib/file-extractor";

/** Builds a minimal valid single-page PDF with selectable ASCII text. */
function buildMinimalPdfBuffer(text: string): Buffer {
  const escaped = text.replace(/([()\\])/g, "\\$1");
  const streamContent = `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${Buffer.byteLength(streamContent, "utf8")} >> stream\n${streamContent}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }

  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return Buffer.from(pdf, "utf8");
}

describe("file-extractor", () => {
  it("detects supported PDF, DOCX, DOC, and image file types", () => {
    expect(detectUploadedFileKind("brief.pdf", "application/pdf")).toBe("pdf");
    expect(
      detectUploadedFileKind(
        "scope.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      ),
    ).toBe("docx");
    expect(detectUploadedFileKind("legacy.doc", "application/msword")).toBe(
      "doc",
    );
    expect(detectUploadedFileKind("chat.png", "image/png")).toBe("image");
    expect(detectUploadedFileKind("photo.jpg", "image/jpeg")).toBe("image");
    expect(detectUploadedFileKind("malware.exe", "application/octet-stream")).toBeNull();
  });

  it("extracts text cleanly from a generated DOCX including Hinglish & ₹", async () => {
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({
              children: [new TextRun("Pages: Home, Menu (मिठाई सूची), Contact")],
            }),
            new Paragraph({
              children: [new TextRun("Budget: ₹50,000 fixed")],
            }),
          ],
        },
      ],
    });
    const buffer = await Packer.toBuffer(doc);

    const result = await extractUploadedFileText({
      buffer,
      fileName: "client-scope.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });

    expect(result.fileKind).toBe("docx");
    expect(result.text).toContain("Pages: Home, Menu (मिठाई सूची), Contact");
    expect(result.text).toContain("Budget: ₹50,000 fixed");
  });

  it("extracts selectable text from a PDF and rejects image-only/empty PDFs with 422", async () => {
    const pdfBuffer = buildMinimalPdfBuffer(
      "Budget is $6,000 and deadline is November 15.",
    );
    const extracted = await extractUploadedFileText({
      buffer: pdfBuffer,
      fileName: "client-request.pdf",
      mimeType: "application/pdf",
    });

    expect(extracted.fileKind).toBe("pdf");
    expect(extracted.text).toContain("Budget is $6,000");

    const emptyPdfBuffer = buildMinimalPdfBuffer("   ");
    await expect(
      extractUploadedFileText({
        buffer: emptyPdfBuffer,
        fileName: "scanned.pdf",
        mimeType: "application/pdf",
      }),
    ).rejects.toMatchObject({ status: 422 });
  });

  it("transcribes uploaded images via vision-capable endpoint and handles missing config cleanly", async () => {
    const tinyPng = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      "base64",
    );

    await expect(
      extractUploadedFileText(
        {
          buffer: tinyPng,
          fileName: "whatsapp-chat.png",
          mimeType: "image/png",
        },
        { config: null },
      ),
    ).rejects.toMatchObject({ status: 422 });

    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: "Need bakery website with Home & Menu pages. Budget ₹40,000.",
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );

    const extracted = await extractUploadedFileText(
      {
        buffer: tinyPng,
        fileName: "whatsapp-chat.png",
        mimeType: "image/png",
      },
      {
        config: {
          baseUrl: "https://api.example.com/v1",
          apiKey: "test-key",
          model: "vision-model",
        },
        fetchFn: mockFetch,
      },
    );

    expect(extracted.fileKind).toBe("image");
    expect(extracted.text).toContain("Budget ₹40,000.");
  });

  it("rejects empty, oversized, and unsupported uploads", async () => {
    await expect(
      extractUploadedFileText({
        buffer: Buffer.alloc(0),
        fileName: "empty.pdf",
        mimeType: "application/pdf",
      }),
    ).rejects.toBeInstanceOf(FileExtractionError);

    await expect(
      extractUploadedFileText({
        buffer: Buffer.alloc(MAX_UPLOAD_BYTES + 1),
        fileName: "huge.pdf",
        mimeType: "application/pdf",
      }),
    ).rejects.toMatchObject({ status: 413 });

    await expect(
      extractUploadedFileText({
        buffer: Buffer.from("hello"),
        fileName: "notes.exe",
        mimeType: "application/octet-stream",
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});

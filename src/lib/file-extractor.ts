import mammoth from "mammoth";
import { extractText as extractPdfText } from "unpdf";
import WordExtractor from "word-extractor";
import { getLlmConfig, type LlmConfig } from "@/lib/llm-client";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_EXTRACTED_CHARS = 20_000;
const VISION_TIMEOUT_MS = 25_000;

export type UploadedFileKind = "pdf" | "docx" | "doc" | "image";

export interface FileExtractionResult {
  fileName: string;
  fileKind: UploadedFileKind;
  text: string;
  charCount: number;
}

export class FileExtractionError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "FileExtractionError";
    this.status = status;
  }
}

const IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

/** Detects supported client-request file type from filename extension and MIME type. */
export function detectUploadedFileKind(
  fileName: string,
  mimeType: string,
): UploadedFileKind | null {
  const lowerName = fileName.trim().toLowerCase();
  const lowerMime = mimeType.trim().toLowerCase();

  if (lowerName.endsWith(".pdf") || lowerMime === "application/pdf") {
    return "pdf";
  }
  if (
    lowerName.endsWith(".docx") ||
    lowerMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (lowerName.endsWith(".doc") || lowerMime === "application/msword") {
    return "doc";
  }
  if (
    IMAGE_MIME_TYPES.has(lowerMime) ||
    /\.(png|jpe?g|webp|gif)$/.test(lowerName)
  ) {
    return "image";
  }

  return null;
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

function resolveImageMimeType(fileName: string, mimeType: string): string {
  const lowerMime = mimeType.trim().toLowerCase();
  if (IMAGE_MIME_TYPES.has(lowerMime)) {
    return lowerMime === "image/jpg" ? "image/jpeg" : lowerMime;
  }
  const lowerName = fileName.trim().toLowerCase();
  if (lowerName.endsWith(".png")) return "image/png";
  if (lowerName.endsWith(".webp")) return "image/webp";
  if (lowerName.endsWith(".gif")) return "image/gif";
  return "image/jpeg";
}

async function extractTextFromPdfBuffer(buffer: Buffer): Promise<string> {
  try {
    const result = await extractPdfText(new Uint8Array(buffer), {
      mergePages: true,
    });
    const text = normalizeExtractedText(
      Array.isArray(result.text) ? result.text.join("\n\n") : (result.text ?? ""),
    );
    if (!text) {
      throw new FileExtractionError(
        "This PDF does not contain selectable text (it may be scanned or image-only). Upload a screenshot/image or paste the text directly.",
        422,
      );
    }
    return text;
  } catch (error) {
    if (error instanceof FileExtractionError) {
      throw error;
    }
    throw new FileExtractionError(
      "Could not read text from this PDF file. Please verify the file is not password-protected or corrupted.",
      422,
    );
  }
}

async function extractTextFromDocxBuffer(buffer: Buffer): Promise<string> {
  try {
    const mammothResult = await mammoth.extractRawText({ buffer });
    const text = normalizeExtractedText(mammothResult.value ?? "");
    if (text) {
      return text;
    }
  } catch {
    // Fall back to WordExtractor below for malformed/variant OpenXML files.
  }

  try {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    const body = normalizeExtractedText(
      doc.getBody({ filterUnicode: false }) ?? "",
    );
    if (!body) {
      throw new FileExtractionError(
        "No readable text was found inside this DOCX document.",
        422,
      );
    }
    return body;
  } catch (error) {
    if (error instanceof FileExtractionError) {
      throw error;
    }
    throw new FileExtractionError(
      "Could not read text from this DOCX file. Make sure it is a valid Word document.",
      422,
    );
  }
}

async function extractTextFromDocBuffer(buffer: Buffer): Promise<string> {
  try {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    const body = normalizeExtractedText(
      doc.getBody({ filterUnicode: false }) ?? "",
    );
    if (!body) {
      throw new FileExtractionError(
        "No readable text was found inside this DOC file.",
        422,
      );
    }
    return body;
  } catch (error) {
    if (error instanceof FileExtractionError) {
      throw error;
    }
    throw new FileExtractionError(
      "Could not read text from this legacy .doc file. Try saving it as .docx or pasting the text directly.",
      422,
    );
  }
}

async function callVisionTranscription(
  config: LlmConfig,
  model: string,
  dataUrl: string,
  fetchFn: typeof fetch,
): Promise<{ ok: true; text: string } | { ok: false; status: number; message: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), VISION_TIMEOUT_MS);

  try {
    const response = await fetchFn(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "You are a verbatim OCR transcriber. Read ALL visible text from the uploaded image or screenshot in its exact original words and script (English, Roman Hinglish, or Devanagari). Preserve numbers, currency symbols (₹, $), dates, and list structure. Return ONLY the transcribed text — no summaries, no translation, no commentary. If there is no readable text, return [NO_TEXT].",
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Transcribe every visible client requirement or message from this image verbatim.",
              },
              {
                type: "image_url",
                image_url: { url: dataUrl },
              },
            ],
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return {
        ok: false,
        status: response.status,
        message: errText,
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content?.trim() ?? "";
    return { ok: true, text: content };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return {
        ok: false,
        status: 504,
        message: "Image transcription timed out.",
      };
    }
    return {
      ok: false,
      status: 502,
      message: "Could not reach model provider for image transcription.",
    };
  } finally {
    clearTimeout(timer);
  }
}

async function extractTextFromImageBuffer(
  buffer: Buffer,
  fileName: string,
  mimeType: string,
  options?: {
    env?: NodeJS.ProcessEnv;
    config?: LlmConfig | null;
    fetchFn?: typeof fetch;
  },
): Promise<string> {
  const env = options?.env ?? process.env;
  const config =
    options && "config" in options ? options.config : getLlmConfig(env);

  if (!config) {
    throw new FileExtractionError(
      "Image text extraction requires a configured vision-capable LLM (set LLM_BASE_URL, LLM_API_KEY, and LLM_VISION_MODEL or LLM_MODEL), or paste the text directly.",
      422,
    );
  }

  const resolvedMime = resolveImageMimeType(fileName, mimeType);
  const dataUrl = `data:${resolvedMime};base64,${buffer.toString("base64")}`;
  const fetchFn = options?.fetchFn ?? fetch;

  const explicitVisionModel = env.LLM_VISION_MODEL?.trim();
  const candidateModels = [explicitVisionModel || config.model];
  if (
    !explicitVisionModel &&
    config.baseUrl.includes("api.groq.com") &&
    config.model !== "meta-llama/llama-4-scout-17b-16e-instruct"
  ) {
    candidateModels.push("meta-llama/llama-4-scout-17b-16e-instruct");
  }

  let lastFailureReason = "";
  for (const model of candidateModels) {
    const result = await callVisionTranscription(config, model, dataUrl, fetchFn);
    if (result.ok) {
      if (!result.text || result.text === "[NO_TEXT]") {
        throw new FileExtractionError(
          "No readable text could be detected in this image. Please upload a clearer screenshot or paste the request text.",
          422,
        );
      }
      return normalizeExtractedText(result.text);
    }
    lastFailureReason = result.message;
    if (result.status === 429) {
      throw new FileExtractionError(
        "The model provider is temporarily rate-limited while reading this image. Please try again shortly or paste the text directly.",
        429,
      );
    }
  }

  const visionUnsupported =
    /vision|image|multimodal|not support/i.test(lastFailureReason);
  throw new FileExtractionError(
    visionUnsupported
      ? `The configured model (${config.model}) does not support image input. Set LLM_VISION_MODEL in .env.local or paste the text directly.`
      : "Could not read text from this image right now. Please try again or paste the text directly.",
    422,
  );
}

/**
 * Extracts readable client-request text from an uploaded PDF, DOCX, DOC, or Image buffer.
 * Throws FileExtractionError with an appropriate HTTP status code on validation or extraction failure.
 */
export async function extractUploadedFileText(
  input: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
  },
  options?: {
    env?: NodeJS.ProcessEnv;
    config?: LlmConfig | null;
    fetchFn?: typeof fetch;
  },
): Promise<FileExtractionResult> {
  if (input.buffer.length === 0) {
    throw new FileExtractionError("The uploaded file is empty.", 400);
  }
  if (input.buffer.length > MAX_UPLOAD_BYTES) {
    throw new FileExtractionError(
      "Uploaded file exceeds the 5 MB size limit.",
      413,
    );
  }

  const fileKind = detectUploadedFileKind(input.fileName, input.mimeType);
  if (!fileKind) {
    throw new FileExtractionError(
      "Unsupported file type. Please upload a PDF, DOC/DOCX document, or PNG/JPG/WEBP/GIF image.",
      400,
    );
  }

  let text: string;
  if (fileKind === "pdf") {
    text = await extractTextFromPdfBuffer(input.buffer);
  } else if (fileKind === "docx") {
    text = await extractTextFromDocxBuffer(input.buffer);
  } else if (fileKind === "doc") {
    text = await extractTextFromDocBuffer(input.buffer);
  } else {
    text = await extractTextFromImageBuffer(
      input.buffer,
      input.fileName,
      input.mimeType,
      options,
    );
  }

  return {
    fileName: input.fileName,
    fileKind,
    text,
    charCount: text.length,
  };
}

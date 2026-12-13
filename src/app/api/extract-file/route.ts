import {
  extractUploadedFileText,
  FileExtractionError,
  MAX_UPLOAD_BYTES,
} from "@/lib/file-extractor";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

/**
 * Extracts text from uploaded PDF, DOC, DOCX, or Image files into plain text
 * for review inside the Client message editor. Never logs uploaded file contents.
 */
export async function POST(request: Request): Promise<Response> {
  const clientIp = getClientIp(request);
  const rateLimit = checkRateLimit(clientIp);

  if (!rateLimit.allowed) {
    return Response.json(
      {
        error: `Too many requests. Please wait ${rateLimit.retryAfterSeconds} seconds and try again.`,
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json(
      { error: "Invalid upload payload. Expected multipart/form-data." },
      { status: 400 },
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json(
      { error: "Please select a PDF, DOC, DOCX, or image file to upload." },
      { status: 400 },
    );
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return Response.json(
      { error: "Uploaded file exceeds the 5 MB size limit." },
      { status: 413 },
    );
  }

  try {
    const arrayBuffer = await file.arrayBuffer();
    const result = await extractUploadedFileText({
      buffer: Buffer.from(arrayBuffer),
      fileName: file.name,
      mimeType: file.type,
    });

    return Response.json(result, { status: 200 });
  } catch (error) {
    if (error instanceof FileExtractionError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    return Response.json(
      { error: "Unexpected error while reading uploaded file." },
      { status: 500 },
    );
  }
}

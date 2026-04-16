// 이력서 파일 → 텍스트 추출 (서버 전용)
// PDF (pdf-parse), DOCX/DOC (mammoth), TXT 지원

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  txt: "text/plain",
};

export async function extractText(
  file: File
): Promise<{ text: string; buffer: Buffer; mimeType: string }> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const mimeType = MIME_BY_EXT[ext] ?? file.type ?? "application/octet-stream";

  if (ext === "pdf") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse");
    const result = await pdfParse(buffer);
    return { text: result.text, buffer, mimeType };
  }

  if (ext === "docx" || ext === "doc") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return { text: result.value, buffer, mimeType };
  }

  if (ext === "txt") {
    return { text: buffer.toString("utf-8"), buffer, mimeType };
  }

  throw new Error(
    `지원하지 않는 파일 형식입니다: .${ext} (PDF, DOCX, TXT만 지원)`
  );
}

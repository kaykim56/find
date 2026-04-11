import Anthropic from "@anthropic-ai/sdk";
import { getSiteById } from "@/lib/site-schemas";
import { getSupabase } from "@/lib/supabase";
import { appendApplicantToSheet, isGoogleConfigured } from "@/lib/google";
import { NextRequest } from "next/server";
import { createHash } from "crypto";

/** 이력서 텍스트에서 이름/이메일/휴대폰 추출. */
function extractApplicantInfo(text: string): { name: string | null; email: string | null; phone: string | null } {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/01[016789][\s-]?\d{3,4}[\s-]?\d{4}/);

  let name: string | null = null;

  // 1) "이름: 홍길동" / "성명: 홍길동" / "Name: John Doe" 패턴 (한 줄 내에서만)
  const labeledMatch = text.match(/(?:^|\n)[ \t]*(?:이름|성명|Name)[ \t]*[:：][ \t]*([가-힣]{2,5}|[A-Za-z][A-Za-z ]{1,30}[A-Za-z])(?=[ \t]*(?:\n|$))/);
  if (labeledMatch) {
    name = labeledMatch[1].trim();
  } else {
    // 2) 첫 줄에 있는 한글 이름 단독 라인 (2~5자)
    const firstLineMatch = text.match(/^[ \t]*([가-힣]{2,5})[ \t]*(?:\n|$)/);
    if (firstLineMatch) name = firstLineMatch[1].trim();
  }

  return {
    name,
    email: emailMatch ? emailMatch[0] : null,
    phone: phoneMatch ? phoneMatch[0].replace(/\s/g, "") : null,
  };
}

/** Supabase + Google(Drive+Sheet)에 이력서/지원자 정보 저장. 실패해도 본 응답 흐름에 영향 없음. */
async function saveResume(params: {
  resumeText: string;
  resumeHash: string;
  siteId: string;
  siteName: string;
  convertedResult: unknown;
  filename: string | null;
  fileType: string | null;
  fileBuffer: Buffer | null;
  fileMimeType: string | null;
}): Promise<void> {
  const info = extractApplicantInfo(params.resumeText);

  // 1. Supabase insert → 이력서 id 확보
  let resumeId: string | null = null;
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("resumes")
      .insert({
        applicant_name: info.name,
        applicant_email: info.email,
        applicant_phone: info.phone,
        resume_text: params.resumeText,
        resume_hash: params.resumeHash,
        target_site_id: params.siteId,
        target_site_name: params.siteName,
        converted_result: params.convertedResult,
        original_filename: params.filename,
        file_type: params.fileType,
      })
      .select("id")
      .single();

    if (error) console.error("[supabase] resume save failed:", error.message);
    else resumeId = data?.id ?? null;
  }

  // 2. Google Sheet에 행 추가 (Drive 업로드는 Service Account 용량 이슈로 스킵)
  if (isGoogleConfigured()) {
    await appendApplicantToSheet({
      name: info.name,
      email: info.email,
      phone: info.phone,
      siteName: params.siteName,
      fileLink: null,
      resumeId: resumeId ?? "",
    });
  }
}

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// ── 응답 캐시 (프로세스 메모리, 이력서 hash + siteId → JSON 결과) ──
const responseCache = new Map<string, { result: unknown; site: { id: string; name: string; color: string }; ts: number }>();
const CACHE_TTL = 30 * 60 * 1000; // 30분

function cacheKey(text: string, siteId: string): string {
  return createHash("md5").update(text).digest("hex") + ":" + siteId;
}

// ── 시스템 프롬프트 (Prompt Caching) ──
const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `이력서 변환 전문가. 사용자 이력서를 잡사이트 양식 JSON으로 변환.
규칙: 원본 정보만 사용, 없으면 빈 문자열, 글자수 제한 준수, 순수 JSON만 응답.
응답: {"site":"사이트명","sections":[{"title":"섹션명","fields":[{"name":"필드명","value":"내용","maxLength":500}]}]}
반복 섹션: {"title":"경력","repeatable":true,"items":[{"label":"회사명","fields":[...]}]}`,
    cache_control: { type: "ephemeral" },
  },
];

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  txt: "text/plain",
};

async function extractText(file: File): Promise<{ text: string; buffer: Buffer; mimeType: string }> {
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

  throw new Error(`지원하지 않는 파일 형식입니다: .${ext} (PDF, DOCX, TXT만 지원)`);
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY가 설정되지 않았습니다. .env.local 파일에 추가해주세요." },
      { status: 500 }
    );
  }

  let resumeText = "";
  let targetSiteId = "";
  let originalFilename: string | null = null;
  let fileType: string | null = null;
  let fileBuffer: Buffer | null = null;
  let fileMimeType: string | null = null;

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const text = formData.get("text") as string | null;
    targetSiteId = (formData.get("site") as string) ?? "";

    if (file && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        return Response.json({ error: "파일 크기는 10MB 이하만 가능합니다." }, { status: 400 });
      }
      const extracted = await extractText(file);
      resumeText = extracted.text;
      fileBuffer = extracted.buffer;
      fileMimeType = extracted.mimeType;
      originalFilename = file.name;
      fileType = file.name.split(".").pop()?.toLowerCase() ?? null;
    } else if (text) {
      resumeText = text;
      fileType = "text";
    } else {
      return Response.json({ error: "파일 또는 텍스트를 입력해주세요." }, { status: 400 });
    }

    if (!resumeText.trim()) {
      return Response.json({ error: "이력서 내용을 추출할 수 없습니다." }, { status: 400 });
    }
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }

  const site = getSiteById(targetSiteId);
  if (!site) {
    return Response.json({ error: "지원하지 않는 사이트입니다." }, { status: 400 });
  }

  // ── 캐시 히트 → 즉시 반환 ──
  const key = cacheKey(resumeText, targetSiteId);
  const resumeHash = createHash("md5").update(resumeText).digest("hex");
  const cached = responseCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    // 캐시 히트여도 DB/구글에는 저장 (유저별 지원 이력 기록)
    // await로 기다려야 serverless 환경에서 함수가 종료되기 전에 저장 완료
    try {
      await saveResume({
        resumeText,
        resumeHash,
        siteId: site.id,
        siteName: site.name,
        convertedResult: cached.result,
        filename: originalFilename,
        fileType,
        fileBuffer,
        fileMimeType,
      });
    } catch (e) {
      console.error("[save] cached save error:", e);
    }
    return Response.json({ result: cached.result, site: cached.site });
  }

  const client = new Anthropic({ apiKey });

  const userPrompt = `${site.name} 양식으로 변환.\n\n양식:\n${site.prompt}\n\n이력서:\n${resumeText.slice(0, 5000)}`;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = client.messages.stream({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 8192,
          messages: [{ role: "user", content: userPrompt }],
          system: SYSTEM_BLOCKS,
        });

        let fullText = "";
        response.on("text", (text) => {
          fullText += text;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "delta", text })}\n\n`));
        });

        await response.finalMessage();

        // 캐시에 저장 + Supabase에 저장
        let parsedResult: unknown = null;
        try {
          const raw = fullText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
          parsedResult = JSON.parse(raw);
          responseCache.set(key, { result: parsedResult, site: { id: site.id, name: site.name, color: site.color }, ts: Date.now() });
        } catch { /* 파싱 실패 시 캐시 안 함 */ }

        // Supabase + Google 저장 — await로 완료 보장 (serverless 환경에서 fire-and-forget은 함수 종료 시 잘림)
        try {
          await saveResume({
            resumeText,
            resumeHash,
            siteId: site.id,
            siteName: site.name,
            convertedResult: parsedResult,
            filename: originalFilename,
            fileType,
            fileBuffer,
            fileMimeType,
          });
        } catch (e) {
          console.error("[save] save error:", e);
        }

        // 클라이언트가 localStorage에 저장할 수 있도록 원본 이력서 텍스트를 함께 전달
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "done",
              site: { id: site.id, name: site.name, color: site.color },
              resumeText,
            })}\n\n`
          )
        );
        controller.close();
      } catch (err) {
        const msg = (err as Error).message;
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

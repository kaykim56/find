import Anthropic from "@anthropic-ai/sdk";
import { getSiteById } from "@/lib/site-schemas";
import { NextRequest } from "next/server";
import { createHash } from "crypto";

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

async function extractText(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const ext = file.name.split(".").pop()?.toLowerCase();

  if (ext === "pdf") {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse");
    const result = await pdfParse(buffer);
    return result.text;
  }

  if (ext === "docx" || ext === "doc") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  if (ext === "txt") {
    return buffer.toString("utf-8");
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

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const text = formData.get("text") as string | null;
    targetSiteId = (formData.get("site") as string) ?? "";

    if (file && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        return Response.json({ error: "파일 크기는 10MB 이하만 가능합니다." }, { status: 400 });
      }
      resumeText = await extractText(file);
    } else if (text) {
      resumeText = text;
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
  const cached = responseCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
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
          max_tokens: 2048,
          messages: [{ role: "user", content: userPrompt }],
          system: SYSTEM_BLOCKS,
        });

        let fullText = "";
        response.on("text", (text) => {
          fullText += text;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "delta", text })}\n\n`));
        });

        await response.finalMessage();

        // 캐시에 저장
        try {
          const raw = fullText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
          const parsed = JSON.parse(raw);
          responseCache.set(key, { result: parsed, site: { id: site.id, name: site.name, color: site.color }, ts: Date.now() });
        } catch { /* 파싱 실패 시 캐시 안 함 */ }

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ type: "done", site: { id: site.id, name: site.name, color: site.color } })}\n\n`));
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

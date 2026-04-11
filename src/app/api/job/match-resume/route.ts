import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";
import { createHash } from "crypto";
import type { Job } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// job.id + resumeHash 로 캐시 (30분 TTL)
const cache = new Map<string, { text: string; ts: number }>();
const CACHE_TTL = 30 * 60 * 1000;

function cacheKey(jobId: string, resumeText: string): string {
  const h = createHash("md5").update(resumeText).digest("hex").slice(0, 16);
  return `${jobId}:${h}`;
}

// 프롬프트 캐싱: 고정 시스템 지시문
const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `너는 채용 매칭 분석가다. 지원자의 이력서와 채용공고를 비교해 합격 가능성을 추정한다.

출력 형식: 순수 JSON 한 개만 (마크다운 블록 없이).
{
  "score": <0~100 정수>,
  "grade": "상" | "중상" | "중" | "중하" | "하",
  "summary": "<1문장, 50자 이내, 핵심 평가>",
  "strengths": ["<강점 1>", "<강점 2>", ...],  // 3~5개
  "gaps": ["<부족한 점 1>", ...],               // 2~5개
  "suggestions": ["<보완 제안 1>", ...]         // 2~4개
}

평가 기준:
- 직무 적합성 (40%): 이력서 직무/경력이 공고 직무와 일치하는가
- 기술 스택 (30%): 공고 태그와 이력서 스킬 일치
- 경력 연차 (20%): 공고 수준에 맞는 연차인가
- 도메인/산업 (10%): 관련 도메인 경험

주의:
- score는 **예측치**이다. 확정적 표현 금지.
- 이력서에 없는 정보는 추측하지 말 것.
- strengths/gaps/suggestions 각 항목은 한국어 한 문장, 30자 이내.
- 순수 JSON만. 설명·주석·마크다운 블록 금지.`,
    cache_control: { type: "ephemeral" },
  },
];

function buildUserPrompt(job: Job, resumeText: string): string {
  return `다음 이력서를 이 공고에 매칭해 평가하라.

[공고]
제목: ${job.title}
회사: ${job.company}
위치: ${job.location}
급여: ${job.salary}
고용형태: ${job.type}
태그: ${job.tags.join(", ") || "(없음)"}
설명: ${job.description || "(없음)"}

[이력서]
${resumeText.slice(0, 6000)}`;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  let job: Job;
  let resumeText: string;
  try {
    const body = await request.json();
    job = body.job;
    resumeText = body.resumeText;
    if (!job?.id || !job?.title) {
      return Response.json({ error: "job 정보가 필요합니다." }, { status: 400 });
    }
    if (!resumeText || resumeText.trim().length === 0) {
      return Response.json({ error: "이력서 텍스트가 필요합니다." }, { status: 400 });
    }
  } catch {
    return Response.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
  }

  const key = cacheKey(job.id, resumeText);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({ type: "delta", text: cached.text })}\n\n`
          )
        );
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
        controller.close();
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

  const client = new Anthropic({ apiKey });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      try {
        const response = client.messages.stream({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 1500,
          messages: [{ role: "user", content: buildUserPrompt(job, resumeText) }],
          system: SYSTEM_BLOCKS,
        });

        let fullText = "";
        response.on("text", (text) => {
          fullText += text;
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ type: "delta", text })}\n\n`)
          );
        });

        await response.finalMessage();
        cache.set(key, { text: fullText, ts: Date.now() });

        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
        );
        controller.close();
      } catch (err) {
        const msg = (err as Error).message;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`)
        );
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

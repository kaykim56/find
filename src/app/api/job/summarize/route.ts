import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";
import type { Job } from "@/lib/jobs";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 프로세스 메모리 캐시 — job.id 단위, 30분 TTL
// 프롬프트가 바뀔 때마다 PROMPT_VERSION을 올려서 기존 캐시를 무효화한다.
const PROMPT_VERSION = "v2";
const cache = new Map<string, { text: string; ts: number }>();
const CACHE_TTL = 30 * 60 * 1000;

// 시스템 블록은 프롬프트 캐싱 대상 (고정 지시문)
// 섹션명은 한국 채용공고에서 실제로 쓰이는 표현과 일치시킨다.
const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `너는 채용공고 분석 전문가다. 주어진 공고 정보를 기반으로 지원자가 빠르게 판단할 수 있도록 4개 섹션으로 정리한다.

출력 형식 (순수 마크다운, 추가 설명 금지):
## 주요업무
- 이 공고에서 담당할 핵심 업무를 불릿 3~5개로 나열한다.
- 각 항목은 한국어 한 문장, 간결하고 명확하게.
- 공고 본문에 명시된 업무만 사용하고, 없으면 직무명/태그에서 합리적으로 도출한다.

## 자격요건
- 이 공고가 요구하는 필수/우대 요건을 불릿 3~6개로 나열한다.
- 형식: "요건명 — 간단 설명" (예: "경력 2년 이상 — 총무/경영지원 실무").
- 자격증·학력·기술스택·경력연차·어학 등이 명시돼 있으면 포함한다.

## 복리후생
- 공고에 명시된 복리후생을 불릿 3~8개로 나열한다. (4대보험, 식대, 연차, 교육비, 인센티브 등)
- 각 항목은 짧은 명사구. 긴 설명 금지.
- 공고에 명시된 복리후생이 없으면 "공고에 명시된 복리후생 정보 없음" 한 줄만 쓴다.

## 기업 정보
- 회사의 사업 분야·규모·특징을 불릿 2~4개로 나열한다.
- 회사명·설명에서 합리적으로 도출 가능한 내용만. 근거 없는 미사여구 금지.

중요:
- 공고 본문에 없는 정보는 추측하지 말고 생략한다.
- "아마도", "일반적으로" 같은 표현 금지.
- 연봉·복지·연차 구체 수치는 공고에 명시된 것만 사용한다.
- 전체 응답은 마크다운만. 서론·결론·주석 금지.
- 섹션 순서는 반드시 위 순서대로 (주요업무 → 자격요건 → 복리후생 → 기업 정보).`,
    cache_control: { type: "ephemeral" },
  },
];

function buildUserPrompt(job: Job): string {
  const sources = job.sources ?? (job.source ? [job.source] : []);
  return `다음 공고를 분석해 4개 섹션으로 정리하라.

제목: ${job.title}
회사: ${job.company}
위치: ${job.location}
급여: ${job.salary}
고용형태: ${job.type}
태그: ${job.tags.join(", ") || "(없음)"}
설명: ${job.description || "(공고에 상세 설명 없음)"}
${sources.length > 0 ? `소스: ${sources.join(", ")}` : ""}`;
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
  try {
    const body = await request.json();
    job = body.job;
    if (!job || !job.id || !job.title) {
      return Response.json({ error: "job 정보가 필요합니다." }, { status: 400 });
    }
  } catch {
    return Response.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
  }

  // 캐시 히트 → 즉시 반환 (SSE 형식 유지)
  const cacheKey = `${PROMPT_VERSION}:${job.id}`;
  const cached = cache.get(cacheKey);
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
          max_tokens: 2048,
          messages: [{ role: "user", content: buildUserPrompt(job) }],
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

        cache.set(cacheKey, { text: fullText, ts: Date.now() });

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

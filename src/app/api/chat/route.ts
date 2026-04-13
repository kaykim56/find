import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";
import { getCachedJobs } from "@/lib/job-cache";
import { loadCronJobs } from "@/lib/cron-jobs";
import { deduplicateJobs } from "@/lib/scrapers/dedup";
import { MOCK_JOBS, type Job } from "@/lib/jobs";
import {
  semanticSearch,
  generateCommentary,
  type SearchIntent,
} from "@/lib/semantic-search";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

// ── Intent Extraction 시스템 프롬프트 (프롬프트 캐싱) ──
const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `너는 채용공고 검색 쿼리 파서다. 유저의 자연어 입력을 분석해 구조화된 JSON으로 변환하라.

대화 히스토리가 주어지면, 가장 최근 메시지를 기준으로 이전 맥락을 반영해 의도를 파악하라.
예: 이전에 "마케팅 서울"로 검색 → 유저가 "대기업만"이라고 하면 → 기존 조건 + 대기업 필터.

출력 (순수 JSON, 설명 금지):
{
  "action": "search" | "clarify",
  "confidence": "high" | "medium" | "low",
  "title": "이 대화 세션의 짧은 제목 (8자 이내, 명사형, 예: '서울 마케팅 탐색', '쿠팡 개발직')",
  "intent": {
    "keywords": ["키워드1", ...],
    "companies": ["회사명", ...],
    "roles": ["직무1", "동의어", ...],
    "regions": ["서울", ...],
    "salaryMin": null,
    "experience": null,
    "extras": ["재택", "스타트업", ...]
  },
  "message": "유저에게 보낼 짧은 응답 (한국어, 1-2문장)",
  "question": null,
  "suggestedChips": []
}

action 결정 기준:
- "search": 최소 1개 이상의 의미 있는 검색어(직무, 회사, 키워드)가 있으면 바로 검색.
  message에는 "OO 관련 공고를 찾아볼게요" 같은 짧은 안내.
- "clarify": 입력이 너무 모호하거나 짧아서(1글자, 의미 불명) 검색 품질이 보장 안 될 때만.
  question에 구체적 질문, suggestedChips에 선택지 3-5개.
  message에 "몇 가지만 더 알면 딱 맞는 공고를 찾을 수 있어요" 류의 안내.
  반드시 "바로 검색" 옵션도 suggestedChips에 포함하라.

규칙:
- 회사명과 직무를 구분하라 (예: "쿠팡" → companies, "마케팅" → roles)
- 직무는 동의어 2-3개 확장 (예: "프론트" → ["프론트엔드","frontend","react"])
- 지역은 정규화 (예: "판교" → ["판교","성남"], "강남" → ["강남","서울"])
- 급여: "5천" → 5000, "억대" → 10000, "시급 만오천" → null (연봉이 아님)
- 확실하지 않은 필드는 null 또는 빈 배열
- message는 반드시 한국어, 존댓말, 친근하지만 전문적인 톤
- 전체 응답은 순수 JSON만. 마크다운 블록·설명·주석 금지.`,
    cache_control: { type: "ephemeral" },
  },
];

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function buildUserPrompt(messages: ChatMessage[]): string {
  if (messages.length === 1) {
    return messages[0].content;
  }
  // 멀티턴: 대화 히스토리를 포함
  const history = messages
    .map((m) => `[${m.role === "user" ? "유저" : "AI"}] ${m.content}`)
    .join("\n");
  return `대화 히스토리:\n${history}\n\n위 대화에서 유저의 최신 검색 의도를 추출하라.`;
}

async function loadJobPool(): Promise<Job[]> {
  const cronJobs = await loadCronJobs();
  const cachedJobs = getCachedJobs();
  if (cronJobs.length > 0 || cachedJobs.length > 0) {
    return deduplicateJobs([...cronJobs, ...cachedJobs]);
  }
  return MOCK_JOBS;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  let messages: ChatMessage[];
  try {
    const body = await request.json();
    messages = body.messages;
    if (!Array.isArray(messages) || messages.length === 0) {
      return Response.json({ error: "messages가 필요합니다." }, { status: 400 });
    }
  } catch {
    return Response.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
  }

  const client = new Anthropic({ apiKey });
  const userPrompt = buildUserPrompt(messages);
  console.log("[chat] userPrompt:", JSON.stringify(userPrompt));

  try {
    // Stage 1: Intent Extraction (Haiku — fast, cheap)
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 1024,
      system: SYSTEM_BLOCKS,
      messages: [{ role: "user", content: buildUserPrompt(messages) }],
    });

    const rawText =
      response.content[0].type === "text" ? response.content[0].text : "";

    // JSON 파싱
    let parsed: {
      action: "search" | "clarify";
      confidence: string;
      title: string;
      intent: SearchIntent;
      message: string;
      question: string | null;
      suggestedChips: string[];
    };

    try {
      let json = rawText.trim();
      const s = json.indexOf("{");
      const e = json.lastIndexOf("}");
      if (s !== -1 && e !== -1) json = json.slice(s, e + 1);
      parsed = JSON.parse(json);
    } catch {
      // 파싱 실패 시 안전 fallback
      return Response.json({
        action: "search",
        title: "공고 검색",
        message: "공고를 찾아볼게요.",
        results: [],
        chips: [],
        followup: "검색어를 좀 더 구체적으로 입력해주시면 더 좋은 결과를 찾을 수 있어요.",
        searchMeta: null,
      });
    }

    // Action: clarify → 바로 반환 (검색 안 함)
    if (parsed.action === "clarify") {
      const chips = (parsed.suggestedChips ?? []).map((label: string) => ({
        label,
        value: label,
      }));
      // "바로 검색" 옵션이 없으면 추가
      if (!chips.some((c: { label: string }) => /바로|검색|전체/.test(c.label))) {
        chips.push({
          label: "그냥 바로 검색해줘",
          value: `${messages[messages.length - 1].content} 전체 검색`,
        });
      }
      return Response.json({
        action: "clarify",
        title: parsed.title || "공고 검색",
        message: parsed.message || parsed.question || "좀 더 알려주시겠어요?",
        results: [],
        chips,
        followup: "",
        searchMeta: null,
      });
    }

    // Action: search → 검색 실행
    const intent: SearchIntent = {
      keywords: parsed.intent?.keywords ?? [],
      companies: parsed.intent?.companies ?? [],
      roles: parsed.intent?.roles ?? [],
      regions: parsed.intent?.regions ?? [],
      salaryMin: parsed.intent?.salaryMin ?? null,
      experience: parsed.intent?.experience ?? null,
      extras: parsed.intent?.extras ?? [],
    };

    const jobPool = await loadJobPool();
    const results = semanticSearch(intent, jobPool);
    const { followup, chips } = generateCommentary(results, intent);

    // 검색 결과 기반 메시지 보강
    let message = parsed.message || "";
    if (results.length > 0 && !message) {
      message = `${results.length}개 공고를 찾았어요.`;
    } else if (results.length === 0) {
      message = "조건에 맞는 공고를 찾지 못했어요. 다른 키워드로 시도해볼까요?";
    }

    return Response.json({
      action: "search",
      title: parsed.title || "공고 검색",
      message,
      results,
      chips,
      followup,
      searchMeta: {
        total: results.length,
        poolSize: jobPool.length,
        intent,
      },
    });
  } catch (err) {
    console.error("[chat] error:", err);
    return Response.json(
      { error: (err as Error).message },
      { status: 500 }
    );
  }
}

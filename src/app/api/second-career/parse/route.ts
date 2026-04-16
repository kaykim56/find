import Anthropic from "@anthropic-ai/sdk";
import { extractText } from "@/lib/extract-text";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// 프로필 추출 프롬프트 (Prompt Caching)
const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `이력서/경력기술서에서 구조화된 프로필 정보를 추출하는 전문가.

규칙:
- 원본에서 확인 가능한 정보만 추출. 추측 금지.
- 없는 정보는 null로.
- 경력 연차는 가장 오래된 입사일부터 현재까지 계산.
- 강점(strengths)은 핵심 역량·성과에서 3~5개 키워드로 요약.
- job_category는 다음 중 하나: "경영/기획", "영업/마케팅", "IT/개발", "디자인", "재무/회계", "인사/총무", "생산/제조", "연구/R&D", "교육/강의", "기타 전문직"

응답 형식 (순수 JSON만, 마크다운 금지):
{
  "name": "이름 또는 null",
  "yearsExp": 숫자 또는 null,
  "jobCategory": "카테고리 또는 null",
  "strengths": ["강점1", "강점2", "강점3"],
  "prevCompany": "가장 최근 회사명 또는 null",
  "region": "근무 지역 또는 null",
  "summary": "2~3줄 경력 요약"
}`,
    cache_control: { type: "ephemeral" },
  },
];

export interface ParsedProfile {
  name: string | null;
  yearsExp: number | null;
  jobCategory: string | null;
  strengths: string[];
  prevCompany: string | null;
  region: string | null;
  summary: string | null;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  let resumeText = "";

  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    const text = formData.get("text") as string | null;

    if (file && file.size > 0) {
      if (file.size > 10 * 1024 * 1024) {
        return Response.json(
          { error: "파일 크기는 10MB 이하만 가능합니다." },
          { status: 400 }
        );
      }
      const extracted = await extractText(file);
      resumeText = extracted.text;
    } else if (text) {
      resumeText = text;
    } else {
      return Response.json(
        { error: "파일 또는 텍스트를 입력해주세요." },
        { status: 400 }
      );
    }

    if (!resumeText.trim()) {
      return Response.json(
        { error: "이력서 내용을 추출할 수 없습니다." },
        { status: 400 }
      );
    }
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 });
  }

  try {
    const client = new Anthropic({ apiKey });

    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 2048,
      system: SYSTEM_BLOCKS,
      messages: [
        {
          role: "user",
          content: `다음 이력서에서 프로필 정보를 추출해주세요:\n\n${resumeText.slice(0, 6000)}`,
        },
      ],
    });

    const raw =
      response.content[0].type === "text" ? response.content[0].text : "";
    const cleaned = raw
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    const parsed: ParsedProfile = JSON.parse(cleaned);

    return Response.json({ ok: true, profile: parsed });
  } catch (err) {
    return Response.json(
      { error: (err as Error).message || "프로필 추출 실패" },
      { status: 500 }
    );
  }
}

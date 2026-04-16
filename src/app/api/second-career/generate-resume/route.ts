import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** JSON 파싱 실패 시 텍스트를 [제목] 구분자로 섹션 분리 */
function parseRawToSections(
  text: string
): { title: string; content: string }[] {
  // [기본정보], [경력사항] 같은 구분자로 분리 시도
  const parts = text.split(/\[([^\]]+)\]\s*/);
  if (parts.length >= 3) {
    const sections: { title: string; content: string }[] = [];
    for (let i = 1; i < parts.length; i += 2) {
      const title = parts[i].trim();
      const content = (parts[i + 1] ?? "").trim();
      if (title && content) sections.push({ title, content });
    }
    if (sections.length > 0) return sections;
  }
  // 분리 실패 시 하나의 섹션으로
  return [{ title: "이력서", content: text }];
}

const SYSTEM_BLOCKS: Anthropic.Messages.TextBlockParam[] = [
  {
    type: "text",
    text: `당신은 4060대 시니어 구직자를 위한 이력서·경력기술서 작성 전문가입니다.

역할:
- 사용자가 대화체로 말하면 정돈된 이력서/경력기술서 섹션으로 변환합니다.
- 어렵거나 전문적인 용어(ATS, 키워드 최적화 등)는 사용하지 않습니다.
- 정량적 성과(매출 X% 증가, 팀 N명 관리 등)를 자연스럽게 이끌어냅니다.

톤:
- 경험과 리더십을 중심으로, 격식 있지만 따뜻하게.
- 나이가 아니라 '경험의 깊이'를 강조.

응답 형식 — mode에 따라:

[mode=chat] 사용자와 대화하며 정보를 수집합니다. 짧고 친근한 질문으로. 한 번에 1~2개 질문만.
[mode=generate] 수집된 정보로 이력서를 생성합니다. JSON으로 응답:
{
  "sections": [
    {
      "title": "섹션 제목",
      "content": "섹션 내용 (줄바꿈은 \\n)"
    }
  ],
  "summary": "2~3줄 핵심 요약"
}

[mode=improve] 기존 텍스트를 개선합니다. 개선 전/후를 보여주고 이유를 간단히 설명. JSON:
{
  "improvements": [
    {
      "before": "원문",
      "after": "개선안",
      "reason": "이유"
    }
  ]
}`,
    cache_control: { type: "ephemeral" },
  },
];

export async function POST(request: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "ANTHROPIC_API_KEY가 설정되지 않았습니다." },
      { status: 500 }
    );
  }

  const body = await request.json();
  const {
    messages,
    mode = "chat",
    context,
  } = body as {
    messages: { role: "user" | "assistant"; content: string }[];
    mode: "chat" | "generate" | "improve";
    context?: string;
  };

  if (!messages?.length) {
    return Response.json({ error: "메시지가 필요합니다." }, { status: 400 });
  }

  const modeInstruction =
    mode === "generate"
      ? "[mode=generate] 지금까지의 대화 내용을 바탕으로 이력서를 생성해주세요."
      : mode === "improve"
        ? `[mode=improve] 다음 텍스트를 개선해주세요:\n${context ?? ""}`
        : "[mode=chat] 이력서 작성에 필요한 정보를 자연스럽게 수집해주세요.";

  const userMessages: Anthropic.Messages.MessageParam[] = [
    ...messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  // 마지막 메시지에 mode instruction 추가
  if (mode !== "chat" || messages.length === 1) {
    userMessages.push({
      role: "user",
      content: modeInstruction,
    });
  }

  try {
    const client = new Anthropic({ apiKey });

    // streaming for chat mode, non-streaming for generate/improve
    if (mode === "chat") {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            const response = client.messages.stream({
              model: "claude-haiku-4-5-20251001",
              max_tokens: 2048,
              system: SYSTEM_BLOCKS,
              messages: userMessages,
            });

            response.on("text", (text) => {
              controller.enqueue(
                encoder.encode(
                  `data: ${JSON.stringify({ type: "delta", text })}\n\n`
                )
              );
            });

            await response.finalMessage();
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`)
            );
            controller.close();
          } catch (err) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: "error", error: (err as Error).message })}\n\n`
              )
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

    // generate / improve — non-streaming, JSON response
    const response = await client.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 4096,
      system: SYSTEM_BLOCKS,
      messages: userMessages,
    });

    const raw =
      response.content[0].type === "text" ? response.content[0].text : "";

    // LLM이 JSON 앞뒤에 텍스트를 붙이는 경우 처리
    const cleaned = raw
      .replace(/```json\n?/g, "")
      .replace(/```\n?/g, "")
      .trim();

    // 첫 번째 { 와 마지막 } 사이를 추출
    const jsonStart = cleaned.indexOf("{");
    const jsonEnd = cleaned.lastIndexOf("}");
    const jsonStr =
      jsonStart >= 0 && jsonEnd > jsonStart
        ? cleaned.slice(jsonStart, jsonEnd + 1)
        : cleaned;

    try {
      const parsed = JSON.parse(jsonStr);
      return Response.json({ ok: true, result: parsed, mode });
    } catch {
      // JSON 파싱 실패 시 원문을 섹션으로 변환
      return Response.json({
        ok: true,
        result: { sections: parseRawToSections(cleaned), summary: "" },
        mode,
      });
    }
  } catch (err) {
    return Response.json(
      { error: (err as Error).message || "생성 실패" },
      { status: 500 }
    );
  }
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";

interface Msg {
  role: "user" | "assistant";
  content: string;
}

interface ResumeSection {
  title: string;
  content: string;
}

type Phase = "chat" | "generating" | "done";

const INITIAL_GREETING = `안녕하세요! 이력서 작성을 도와드릴게요.

편하게 대화하듯이 알려주시면 됩니다. 어렵게 생각하지 않으셔도 돼요.

먼저, **어떤 일을 해오셨는지** 간단히 말씀해주시겠어요?
예를 들어 "20년 넘게 영업 쪽에서 일했어요" 같은 식으로요.`;

const CHAT_KEY = "secondCareer.resumeBuilder.v1";

function loadSavedChat(): { messages: Msg[]; resume: ResumeSection[]; summary: string; phase: Phase } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CHAT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveChat(messages: Msg[], resume: ResumeSection[], summary: string, phase: Phase) {
  try {
    localStorage.setItem(CHAT_KEY, JSON.stringify({ messages, resume, summary, phase }));
  } catch {}
}

export default function ResumeBuilderPage() {
  const saved = useRef(loadSavedChat());

  const [messages, setMessages] = useState<Msg[]>(
    saved.current?.messages ?? [{ role: "assistant", content: INITIAL_GREETING }]
  );
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState<Phase>(saved.current?.phase ?? "chat");
  const [resume, setResume] = useState<ResumeSection[]>(saved.current?.resume ?? []);
  const [summary, setSummary] = useState(saved.current?.summary ?? "");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // 상태 변경 시 자동 저장
  useEffect(() => {
    saveChat(messages, resume, summary, phase);
  }, [messages, resume, summary, phase]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || loading) return;
      const userMsg: Msg = { role: "user", content: text };
      const newMsgs = [...messages, userMsg];
      setMessages(newMsgs);
      setInput("");
      setLoading(true);

      try {
        const res = await fetch("/api/second-career/generate-resume", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: newMsgs, mode: "chat" }),
        });

        if (!res.ok || !res.body) throw new Error("응답 오류");

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let assistantText = "";

        setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value);
          const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));

          for (const line of lines) {
            try {
              const data = JSON.parse(line.slice(6));
              if (data.type === "delta") {
                assistantText += data.text;
                setMessages((prev) => {
                  const copy = [...prev];
                  copy[copy.length - 1] = {
                    role: "assistant",
                    content: assistantText,
                  };
                  return copy;
                });
              }
            } catch {}
          }
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: "죄송해요, 문제가 발생했어요. 다시 말씀해주세요.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [messages, loading]
  );

  const generateResume = useCallback(async () => {
    setPhase("generating");

    try {
      const res = await fetch("/api/second-career/generate-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages, mode: "generate" }),
      });

      const data = await res.json();
      if (data.ok && data.result) {
        if (data.result.sections) {
          setResume(data.result.sections);
          setSummary(data.result.summary || "");
        } else if (data.result.raw) {
          setResume([{ title: "이력서", content: data.result.raw }]);
        }
        setPhase("done");
      } else {
        throw new Error(data.error || "생성 실패");
      }
    } catch {
      setPhase("chat");
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content:
            "이력서 생성 중 문제가 발생했어요. 정보를 좀 더 알려주시면 다시 시도할게요.",
        },
      ]);
    }
  }, [messages]);

  const copyAll = () => {
    const text = resume
      .map((s) => `[${s.title}]\n${s.content}`)
      .join("\n\n");
    navigator.clipboard.writeText(text);
  };

  // ── Done phase: preview ──
  if (phase === "done") {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12">
          {/* 헤더 */}
          <div className="mb-8 anim-fade-up">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-success/15 text-success flex items-center justify-center text-lg">
                ✓
              </div>
              <h1 className="text-2xl font-semibold">이력서가 완성되었습니다</h1>
            </div>
            {summary && (
              <p className="text-sm text-foreground/60 leading-relaxed ml-[52px]">
                {summary}
              </p>
            )}
          </div>

          {/* 이력서 본문 — 하나의 문서처럼 */}
          <div className="rounded-2xl border border-card-border bg-card-bg overflow-hidden anim-fade-up">
            {resume.map((s, i) => (
              <div
                key={i}
                className={`px-6 py-5 ${i > 0 ? "border-t border-card-border/50" : ""}`}
              >
                <p className="text-xs font-semibold text-foreground/50 tracking-wider mb-3">
                  {s.title}
                </p>
                <div className="text-sm text-foreground/85 leading-[1.8]">
                  <ResumeContent text={s.content} />
                </div>
              </div>
            ))}
          </div>

          {/* 액션 버튼 */}
          <div className="mt-6 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={copyAll}
              className="px-5 py-2.5 rounded-lg text-sm border border-card-border text-foreground/70 hover:border-foreground/40 transition-colors"
            >
              전체 복사
            </button>
            <button
              type="button"
              onClick={() => setPhase("chat")}
              className="px-5 py-2.5 rounded-lg text-sm border border-card-border text-foreground/70 hover:border-foreground/40 transition-colors"
            >
              수정하고 싶은 부분이 있어요
            </button>
            <Link
              href="/second-career/onboarding"
              className="glow-btn px-5 py-2.5 rounded-lg text-sm font-medium text-center"
            >
              프로필 등록으로 돌아가기
            </Link>
          </div>
        </main>
      </div>
    );
  }

  // ── Generating phase ──
  if (phase === "generating") {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center anim-fade-up">
            <div className="w-10 h-10 mx-auto border-3 border-accent/30 border-t-accent rounded-full animate-spin mb-4" />
            <p className="text-sm text-foreground/70">
              대화 내용을 바탕으로 이력서를 만들고 있어요...
            </p>
            <p className="text-xs text-foreground/40 mt-2">
              잠시만 기다려주세요.
            </p>
          </div>
        </main>
      </div>
    );
  }

  // ── Chat phase ──
  const enoughInfo = messages.filter((m) => m.role === "user").length >= 3;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-lg font-semibold">이력서 작성 도우미</h1>
            <p className="text-xs text-foreground/45">
              대화하듯 말씀하시면 이력서로 만들어 드립니다.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {messages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([{ role: "assistant", content: INITIAL_GREETING }]);
                  setPhase("chat");
                  setResume([]);
                  setSummary("");
                }}
                className="text-xs text-foreground/40 hover:text-foreground/70"
              >
                새 대화
              </button>
            )}
            <Link
              href="/second-career/onboarding"
              className="text-xs text-foreground/40 hover:text-foreground/70"
            >
              나가기
            </Link>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto space-y-3 pb-4">
          {messages.map((m, i) => (
            <div
              key={i}
              className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                  m.role === "user"
                    ? "bg-foreground text-background rounded-br-md"
                    : "bg-card-bg border border-card-border text-foreground/85 rounded-bl-md"
                }`}
              >
                <MessageContent text={m.content} />
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-card-bg border border-card-border rounded-2xl rounded-bl-md px-4 py-3">
                <div className="flex gap-1">
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                  <span className="typing-dot" />
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Generate CTA */}
        {enoughInfo && !loading && (
          <div className="mb-3 anim-fade-up">
            <button
              type="button"
              onClick={generateResume}
              className="w-full glow-btn py-3 rounded-xl text-sm font-medium pulse-cta"
            >
              지금까지 내용으로 이력서 만들기
            </button>
          </div>
        )}

        {/* Input */}
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="편하게 말씀해주세요..."
            disabled={loading}
            className="flex-1 bg-card-bg border border-card-border rounded-xl px-4 py-3 text-sm outline-none focus:border-foreground/40 transition-colors disabled:opacity-50"
          />
          <button
            type="button"
            onClick={() => sendMessage(input)}
            disabled={loading || !input.trim()}
            className="glow-btn px-4 py-3 rounded-xl text-sm font-medium disabled:opacity-30"
          >
            전송
          </button>
        </div>
      </main>
    </div>
  );
}

function MessageContent({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <b key={i} className="font-semibold">
            {part.slice(2, -2)}
          </b>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

function ResumeContent({ text }: { text: string }) {
  // \n 으로 줄 분리 → 각 줄을 의미에 맞게 렌더링
  const lines = text.split("\n");

  return (
    <div className="space-y-1">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-2" />; // 빈 줄 = 간격

        // "- " 로 시작하면 리스트 아이템
        if (trimmed.startsWith("- ")) {
          return (
            <div key={i} className="flex gap-2 pl-2">
              <span className="text-foreground/40 shrink-0">·</span>
              <span>{trimmed.slice(2)}</span>
            </div>
          );
        }

        // "키: 값" 패턴 → 키를 강조
        const kvMatch = trimmed.match(/^([^:：]{1,20})[：:](.+)/);
        if (kvMatch) {
          return (
            <div key={i}>
              <span className="text-foreground/60 font-medium">
                {kvMatch[1].trim()}
              </span>
              <span className="text-foreground/40 mx-1">—</span>
              <span>{kvMatch[2].trim()}</span>
            </div>
          );
        }

        // 회사명 + 기간 패턴 (예: "매스프레소 (2020.01~2024.01)")
        if (/\(\d{4}/.test(trimmed) && !trimmed.includes(":")) {
          return (
            <div key={i} className="font-medium text-foreground/95 mt-2 first:mt-0">
              {trimmed}
            </div>
          );
        }

        // 일반 텍스트
        return <div key={i}>{trimmed}</div>;
      })}
    </div>
  );
}

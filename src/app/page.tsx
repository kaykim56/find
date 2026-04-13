"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import Header from "@/components/Header";
import ChatInput from "@/components/chat/ChatInput";
import ChatMessage from "@/components/chat/ChatMessage";
import ChatThread from "@/components/chat/ChatThread";
import JobResultsPanel from "@/components/results/JobResultsPanel";
import {
  type ChatMessage as Msg,
  type ChatPhase,
  createUserMessage,
  createAssistantMessage,
  toApiMessages,
  saveRecentChat,
  getRecentChats,
  type RecentChat,
} from "@/lib/chat-session";
import type { MatchResult } from "@/lib/jobs";

// ── 상태 유지 (뒤로가기 대응) ──
const STATE_KEY = "find.chatState.v1";

interface PersistedState {
  messages: Msg[];
  phase: ChatPhase;
  results: MatchResult[];
  lastQuery: string;
}

function persistState(state: PersistedState) {
  try { sessionStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch {}
}

function loadState(): PersistedState | null {
  try {
    const raw = sessionStorage.getItem(STATE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export default function Home() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [phase, setPhase] = useState<ChatPhase>("landing");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [lastQuery, setLastQuery] = useState("");
  const [searchMeta, setSearchMeta] = useState<{
    roles: string[]; regions: string[]; companies: string[];
    salaryMin: number | null; experience: string | null;
  } | null>(null);
  const [recentChats, setRecentChats] = useState<RecentChat[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const initialized = useRef(false);

  // 마운트 시 복원 — 뒤로가기(popstate)로 돌아왔을 때만
  // 새로 홈에 진입하면 항상 랜딩. 상세 페이지로 갈 때 flag를 세우고,
  // 돌아오면 flag를 보고 복원.
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    setRecentChats(getRecentChats());

    // navigation type이 "back_forward"(뒤로가기/앞으로가기)일 때만 복원
    const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const isBackForward = navEntries.length > 0 && navEntries[0].type === "back_forward";

    if (isBackForward) {
      const saved = loadState();
      if (saved && saved.messages.length > 0) {
        setMessages(saved.messages);
        setPhase(saved.phase);
        setResults(saved.results);
        setLastQuery(saved.lastQuery);
      }
    }
  }, []);

  // 상태 저장
  useEffect(() => {
    if (!initialized.current) return;
    if (messages.length > 0) {
      persistState({ messages, phase, results, lastQuery });
    }
  }, [messages, phase, results, lastQuery]);

  // 채팅 스크롤
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // ── 메시지 전송 ──
  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || loading) return;

      const userMsg = createUserMessage(text);
      const newMessages = [...messages, userMsg];
      setMessages(newMessages);
      setLoading(true);
      setLastQuery(text);

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: toApiMessages(newMessages) }),
        });

        if (!res.ok) throw new Error("검색 중 오류가 발생했어요.");

        const data = await res.json();

        if (data.action === "clarify") {
          setMessages((prev) => [
            ...prev,
            createAssistantMessage(data.message, { chips: data.chips }),
          ]);
          setPhase("clarify");
        } else {
          const searchResults: MatchResult[] = data.results ?? [];
          setMessages((prev) => [
            ...prev,
            createAssistantMessage(data.message, {
              chips: data.chips,
              results: searchResults,
              followup: data.followup,
            }),
          ]);
          setResults(searchResults);
          setPhase("results");
          if (data.searchMeta?.intent) {
            setSearchMeta(data.searchMeta.intent);
          }
          if (searchResults.length > 0) {
            saveRecentChat({
              query: text,
              resultCount: searchResults.length,
              intent: data.searchMeta?.intent,
            });
          }
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          createAssistantMessage(
            (err as Error).message || "문제가 발생했어요. 다시 시도해주세요."
          ),
        ]);
      } finally {
        setLoading(false);
      }
    },
    [messages, loading]
  );

  const handleChipClick = useCallback(
    (value: string) => {
      if (value && !loading) sendMessage(value);
    },
    [sendMessage, loading]
  );

  const handleNewSearch = useCallback(() => {
    setMessages([]);
    setResults([]);
    setPhase("landing");
    setLastQuery("");
    try { sessionStorage.removeItem(STATE_KEY); } catch {}
  }, []);

  const isLanding = phase !== "results";
  const hasMessages = messages.length > 0;

  // 결과 화면 하단 ChatInput의 맥락적 타이핑 문구
  const contextualHints = useMemo(
    () => buildContextualHints(searchMeta, results),
    [searchMeta, results]
  );

  // ───────────────────────────────────────────────
  // 결과 화면: 상단 스레드 + 카드 리스트 + 하단 입력
  // ───────────────────────────────────────────────
  if (!isLanding) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />

        {/* 대화 스레드 (접기/펼치기) */}
        <ChatThread
          messages={messages}
          onChipClick={handleChipClick}
          onNewSearch={handleNewSearch}
        />

        {/* 공고 리스트 */}
        <div className="flex-1">
          <JobResultsPanel results={results} query={lastQuery} />
        </div>

        {/* 하단 고정 입력 */}
        <div className="sticky bottom-0 z-40 bg-background/90 backdrop-blur-md border-t border-card-border/50">
          <div className="max-w-4xl mx-auto px-4 py-3">
            {loading && <SearchProgressMini />}
            <ChatInput
              onSend={sendMessage}
              disabled={loading}
              placeholder="조건을 바꾸거나 새로운 검색을 해보세요..."
              animatePlaceholder={!loading}
              typingExamples={contextualHints}
            />
          </div>
        </div>
      </div>
    );
  }

  // ───────────────────────────────────────────────
  // 랜딩 + 채팅 (입력 전/중)
  // ───────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* 메인 영역: 중앙 정렬 */}
      <main className="flex-1 flex flex-col items-center justify-center px-4">
        <div className="w-full max-w-2xl flex flex-col gap-4">
          {/* 타이틀 */}
          {!hasMessages && !loading && (
            <div className="text-center space-y-2 anim-fade-up">
              <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">
                Find
              </h1>
              <p className="text-foreground/40 text-sm">
                어떤 일을 찾고 계세요?
              </p>
            </div>
          )}

          {/* 대화 메시지 */}
          {hasMessages && (
            <div className="space-y-3 overflow-y-auto max-h-[50vh] px-1">
              {messages.map((msg) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  onChipClick={handleChipClick}
                />
              ))}
            </div>
          )}

          {/* 검색 진행 상태 */}
          {loading && <SearchProgress query={lastQuery} />}

          {/* 스크롤 앵커 */}
          <div ref={chatEndRef} />

          {/* 안내 + 입력창 */}
          {!hasMessages && !loading && (
            <p className="text-xs text-foreground/30 text-left pl-1">
              직무, 회사, 조건 등 자유롭게 입력하세요
            </p>
          )}
          <div className="w-full">
            <ChatInput
              onSend={sendMessage}
              disabled={loading}
              animatePlaceholder={!hasMessages && !loading}
            />
          </div>

          {/* 최근 대화 */}
          {!hasMessages && !loading && recentChats.length > 0 && (
            <RecentChatsSection
              chats={recentChats}
              onSelect={(query) => sendMessage(query)}
            />
          )}
        </div>
      </main>
    </div>
  );
}

// ── 최근 대화 (2개 미리보기 + 전체보기 모달) ──
function RecentChatsSection({
  chats,
  onSelect,
}: {
  chats: RecentChat[];
  onSelect: (query: string) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const preview = chats.slice(0, 2);

  return (
    <>
      <div className="w-full space-y-2 anim-fade-up">
        <p className="text-xs text-foreground/30 px-1">최근 대화</p>
        <div className="space-y-1.5">
          {preview.map((rc, i) => (
            <RecentChatCard key={i} chat={rc} onSelect={onSelect} />
          ))}
        </div>
        {chats.length > 2 && (
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="w-full text-center py-2 text-xs text-foreground/30 hover:text-foreground/60 transition-colors"
          >
            전체 대화 {chats.length}개 보기 →
          </button>
        )}
      </div>

      {/* 전체 보기 모달 */}
      {showAll && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={() => setShowAll(false)}
        >
          <div
            className="w-full max-w-lg max-h-[70vh] bg-background border border-card-border rounded-2xl overflow-hidden anim-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-card-border/50">
              <h3 className="text-sm font-medium text-foreground/80">
                최근 대화 ({chats.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowAll(false)}
                className="text-foreground/30 hover:text-foreground/70 text-lg leading-none"
              >
                ×
              </button>
            </div>
            <div className="overflow-y-auto max-h-[calc(70vh-60px)] p-3 space-y-1.5">
              {chats.map((rc, i) => (
                <RecentChatCard
                  key={i}
                  chat={rc}
                  onSelect={(q) => {
                    setShowAll(false);
                    onSelect(q);
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function RecentChatCard({
  chat,
  onSelect,
}: {
  chat: RecentChat;
  onSelect: (query: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(chat.query)}
      className="w-full text-left px-4 py-3 rounded-xl border border-card-border/60 bg-card-bg/30 hover:bg-card-bg hover:border-foreground/15 transition-all group"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm text-foreground/70 group-hover:text-foreground/90 font-medium truncate">
            {chat.title}
          </p>
          {chat.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {chat.tags.map((tag, i) => (
                <span
                  key={i}
                  className="px-1.5 py-0.5 text-[10px] rounded bg-card-border/50 text-foreground/40"
                >
                  {tag}
                </span>
              ))}
              <span className="text-[10px] text-foreground/25 ml-1 self-center">
                · {chat.resultCount}개
              </span>
            </div>
          )}
          {chat.tags.length === 0 && (
            <p className="text-[11px] text-foreground/30 mt-0.5">
              {chat.resultCount}개 공고
            </p>
          )}
        </div>
        <span className="text-[10px] text-foreground/20 shrink-0 mt-0.5">
          {formatTimeAgo(chat.timestamp)}
        </span>
      </div>
    </button>
  );
}

function formatTimeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "방금 전";
  if (min < 60) return `${min}분 전`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}시간 전`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}일 전`;
  return `${Math.floor(day / 7)}주 전`;
}

// ── 검색 진행 상태 애니메이션 ──
const SEARCH_STEPS = [
  { icon: "🔍", text: "공고 데이터베이스를 탐색하고 있어요" },
  { icon: "💼", text: "적합한 직무의 공고를 찾고 있어요" },
  { icon: "💰", text: "연봉 조건을 맞춰보고 있어요" },
  { icon: "📍", text: "희망 지역 공고를 확인하고 있어요" },
  { icon: "✨", text: "최적의 공고를 정리하고 있어요" },
];

function SearchProgress({ query }: { query: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    setStep(0);
    const delays = [0, 1200, 2800, 4500, 6500];
    const timers = delays.map((delay, i) =>
      setTimeout(() => setStep(i), delay)
    );
    return () => timers.forEach(clearTimeout);
  }, [query]);

  return (
    <div className="space-y-4 px-1 anim-fade-up">
      {/* 진행 바 */}
      <div className="h-1 rounded-full bg-card-border/30 overflow-hidden">
        <div
          className="h-full rounded-full bg-accent/60 transition-all duration-1000 ease-out"
          style={{ width: `${Math.min(((step + 1) / SEARCH_STEPS.length) * 100, 95)}%` }}
        />
      </div>

      {/* 단계 목록 */}
      <div className="space-y-2">
        {SEARCH_STEPS.map((s, i) => {
          const isActive = i === step;
          const isDone = i < step;
          const isPending = i > step;

          return (
            <div
              key={i}
              className={`flex items-center gap-3 py-1.5 px-3 rounded-lg transition-all duration-500 ${
                isActive
                  ? "bg-card-bg border border-card-border/60 text-foreground/90"
                  : isDone
                    ? "text-foreground/30"
                    : "text-foreground/10"
              }`}
              style={{
                opacity: isPending ? 0 : 1,
                transform: isPending ? "translateY(4px)" : "none",
                transition: "all 0.4s ease-out",
              }}
            >
              <span className="text-sm w-5 text-center shrink-0">
                {isDone ? (
                  <span className="text-success">✓</span>
                ) : isActive ? (
                  <span>{s.icon}</span>
                ) : null}
              </span>
              <span className={`text-sm ${isActive ? "font-medium" : ""}`}>
                {s.text}
              </span>
              {isActive && (
                <div className="ml-auto w-3 h-3 border-2 border-accent/30 border-t-accent rounded-full animate-spin shrink-0" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── 검색 결과 기반 맥락적 입력 유도 문구 생성 ──
function buildContextualHints(
  meta: { roles: string[]; regions: string[]; companies: string[]; salaryMin: number | null; experience: string | null } | null,
  results: MatchResult[]
): string[] {
  const hints: string[] = [];
  const role = meta?.roles?.[0] ?? "";
  const region = meta?.regions?.[0] ?? "";
  const company = meta?.companies?.[0] ?? "";

  // 직무 기반 세분화 제안
  const ROLE_SUBTYPES: Record<string, string[]> = {
    마케팅: ["퍼포먼스 마케팅만 보고 싶어요", "콘텐츠 마케팅 쪽은 없나요?", "브랜드 마케팅으로 좁혀주세요"],
    마케터: ["퍼포먼스 마케팅만 보고 싶어요", "콘텐츠 마케팅 쪽은 없나요?", "브랜드 마케팅으로 좁혀주세요"],
    개발: ["프론트엔드만 볼게요", "백엔드 포지션으로 바꿔주세요", "풀스택 포지션 있나요?"],
    프론트엔드: ["React 위주로 보여주세요", "스타트업만 볼 수 있나요?", "신입도 가능한 곳이 있나요?"],
    백엔드: ["Java/Spring 위주로 보여주세요", "Node.js 쓰는 곳만 볼게요", "클라우드 경험 필수인 곳은?"],
    디자인: ["UX 디자인만 보여주세요", "UI 디자이너 포지션 있나요?", "브랜드 디자인 쪽은요?"],
    영업: ["IT 영업만 볼게요", "B2B 영업 포지션 있나요?", "인센티브 높은 곳 위주로 보여주세요"],
    기획: ["서비스 기획만 보여주세요", "PM 포지션으로 좁혀주세요", "신사업 기획 있나요?"],
    총무: ["인사총무 겸직인 곳은?", "대기업 총무만 볼게요", "경영지원 포지션도 포함해주세요"],
    데이터: ["데이터 분석가만 보여주세요", "데이터 엔지니어 포지션은?", "ML 엔지니어도 포함해주세요"],
  };

  for (const [key, subs] of Object.entries(ROLE_SUBTYPES)) {
    if (role.includes(key)) {
      hints.push(subs[0], subs[1]);
      break;
    }
  }

  // 지역 제안
  if (region) {
    hints.push(`${region} 말고 다른 지역도 볼 수 있나요?`);
  } else {
    hints.push("희망 근무 지역이 있으면 알려주세요");
  }

  // 연봉 제안
  if (meta?.salaryMin) {
    hints.push(`연봉 ${Math.round(meta.salaryMin / 100) * 100}만원 이상만 보여주세요`);
  } else {
    hints.push("희망 연봉을 알려주시면 맞춤 결과를 드릴게요");
  }

  // 경력 제안
  if (!meta?.experience) {
    hints.push("경력 몇 년차인지 알려주세요");
  }

  // 회사/규모 제안
  if (!company) {
    hints.push("관심 있는 회사가 있으면 말씀해주세요");
    hints.push("스타트업과 대기업 중 어디가 좋으세요?");
  }

  // 고용형태 제안
  hints.push("정규직만 볼까요?");

  // 결과 수 기반
  if (results.length >= 20) {
    hints.push("조건을 더 좁혀볼까요?");
  } else if (results.length < 5 && results.length > 0) {
    hints.push("조건을 넓혀서 더 찾아볼까요?");
  }

  // 최대 6개로 제한
  return hints.slice(0, 6);
}

function SearchProgressMini() {
  const [idx, setIdx] = useState(0);
  const labels = ["공고를 탐색하는 중...", "조건을 맞춰보는 중...", "결과를 정리하는 중..."];
  useEffect(() => {
    const t = setInterval(() => setIdx((prev) => (prev + 1) % labels.length), 2000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-2 mb-2 px-1">
      <div className="w-3 h-3 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
      <span className="text-xs text-foreground/50 transition-opacity">{labels[idx]}</span>
    </div>
  );
}

"use client";

import { useState } from "react";
import type { ChatMessage as Msg } from "@/lib/chat-session";

interface ChatThreadProps {
  messages: Msg[];
  onChipClick: (value: string) => void;
  onNewSearch: () => void;
}

/**
 * 대화 히스토리를 스레드로 보여주는 컴포넌트.
 *
 * 위계:
 * - 첫 번째 유저 메시지 = 검색 쿼리 (스레드 타이틀)
 * - 이후 메시지들 = 정교화 과정 (접었을 때 숨겨짐)
 * - 마지막 AI 메시지의 결과 수 = 현재 상태 요약
 *
 * 접힌 상태: "광고 영업 서울 → 대기업만 → 3개 공고"
 * 펼친 상태: 전체 대화 메시지 표시
 */
export default function ChatThread({
  messages,
  onChipClick,
  onNewSearch,
}: ChatThreadProps) {
  const [expanded, setExpanded] = useState(false);

  if (messages.length === 0) return null;

  // 첫 유저 메시지 = 원래 검색어
  const firstUserMsg = messages.find((m) => m.role === "user");
  // 유저 메시지들 (정교화 흐름 추적)
  const userMessages = messages.filter((m) => m.role === "user");
  // 마지막 AI 메시지
  const lastAiMsg = [...messages].reverse().find((m) => m.role === "assistant");
  const resultCount = lastAiMsg?.results?.length ?? 0;

  // 접힌 상태: 검색 흐름 요약 한 줄
  const breadcrumb = userMessages.map((m) => m.content).join("  →  ");

  return (
    <div className="border-b border-card-border/50 anim-fade-up">
      {/* 접힌 상태 헤더 */}
      <div className="px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-2 min-w-0 flex-1 text-left group"
        >
          <span className="text-foreground/30 text-xs shrink-0 transition-transform group-hover:text-foreground/50"
            style={{ transform: expanded ? "rotate(90deg)" : "rotate(0deg)" }}
          >
            ▸
          </span>
          <span className="text-sm text-foreground/70 truncate">
            {breadcrumb}
          </span>
          <span className="text-xs text-foreground/30 shrink-0">
            → {resultCount}개 공고
          </span>
        </button>

        <button
          type="button"
          onClick={onNewSearch}
          className="shrink-0 px-3 py-1 text-[11px] rounded-lg border border-card-border text-foreground/40 hover:text-foreground/70 hover:border-foreground/20 transition-all"
        >
          새 검색
        </button>
      </div>

      {/* 펼친 상태: 전체 대화 */}
      {expanded && (
        <div className="px-4 sm:px-6 lg:px-8 pb-4 space-y-2.5 anim-fade-up">
          {messages.map((msg) => {
            const isUser = msg.role === "user";
            const isFirst = msg.id === firstUserMsg?.id;

            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? "justify-end" : "justify-start"} ${
                  !isFirst && isUser ? "pl-6" : ""
                }`}
              >
                <div
                  className={`max-w-[80%] px-3 py-2 rounded-xl text-xs leading-relaxed ${
                    isUser
                      ? isFirst
                        ? "bg-foreground/10 text-foreground/90 font-medium"
                        : "bg-foreground/5 text-foreground/60"
                      : "bg-card-bg border border-card-border/50 text-foreground/70"
                  }`}
                >
                  {msg.content}

                  {/* 칩 (마지막 AI 메시지만) */}
                  {msg.chips &&
                    msg.chips.length > 0 &&
                    msg.id === lastAiMsg?.id && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {msg.chips.map((chip, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() =>
                              chip.value && onChipClick(chip.value)
                            }
                            className="px-2 py-0.5 text-[10px] rounded-full border border-foreground/10 text-foreground/50 hover:text-foreground/80 hover:bg-foreground/5 transition-all"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    )}
                </div>
              </div>
            );
          })}

          {/* 후속 메시지 */}
          {lastAiMsg?.followup && (
            <div className="text-[11px] text-foreground/40 pl-1 pt-1">
              💡 {lastAiMsg.followup}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

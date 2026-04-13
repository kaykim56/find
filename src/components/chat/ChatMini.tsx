"use client";

import { useRef, useEffect } from "react";
import type { ChatMessage as Msg } from "@/lib/chat-session";
import ChatMessage, { TypingIndicator } from "./ChatMessage";
import ChatInput from "./ChatInput";

interface ChatMiniProps {
  messages: Msg[];
  loading: boolean;
  onSend: (message: string) => void;
  onChipClick: (value: string) => void;
}

export default function ChatMini({
  messages,
  loading,
  onSend,
  onChipClick,
}: ChatMiniProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  return (
    <aside className="chat-mini-panel w-[300px] shrink-0 flex flex-col h-full anim-slide-left">
      {/* 헤더 */}
      <div className="px-3 py-3 border-b border-card-border/50">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
          <span className="text-xs font-medium text-foreground/70">
            Find 어시스턴트
          </span>
        </div>
      </div>

      {/* 메시지 영역 */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 py-3 space-y-3 scrollbar-thin"
      >
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            message={msg}
            onChipClick={onChipClick}
            compact
          />
        ))}
        {loading && <TypingIndicator compact />}
      </div>

      {/* 입력 */}
      <div className="px-3 pb-3 pt-1">
        <ChatInput
          onSend={onSend}
          disabled={loading}
          placeholder="조건을 더 말해보세요..."
          compact
        />
      </div>
    </aside>
  );
}

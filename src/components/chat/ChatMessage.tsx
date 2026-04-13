"use client";

import type { ChatMessage as Msg, ChatChip } from "@/lib/chat-session";

interface ChatMessageProps {
  message: Msg;
  onChipClick?: (value: string) => void;
  compact?: boolean;
}

export default function ChatMessage({
  message,
  onChipClick,
  compact = false,
}: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} anim-fade-up`}
    >
      <div
        className={`max-w-[85%] ${compact ? "max-w-full" : ""} ${
          isUser
            ? "bg-foreground/10 rounded-2xl rounded-br-md"
            : "bg-card-bg border border-card-border rounded-2xl rounded-bl-md"
        } ${compact ? "px-3 py-2" : "px-4 py-3"}`}
      >
        <p
          className={`text-foreground/90 leading-relaxed whitespace-pre-wrap ${
            compact ? "text-xs" : "text-sm"
          }`}
        >
          {message.content}
        </p>

        {/* 칩 */}
        {message.chips && message.chips.length > 0 && (
          <div className={`flex flex-wrap gap-1.5 ${compact ? "mt-2" : "mt-3"}`}>
            {message.chips.map((chip: ChatChip, i: number) => (
              <button
                key={i}
                type="button"
                onClick={() => chip.value && onChipClick?.(chip.value)}
                className={`rounded-full border border-foreground/15 bg-foreground/5 text-foreground/70 hover:bg-foreground/10 hover:text-foreground/90 transition-all ${
                  compact
                    ? "px-2 py-0.5 text-[10px]"
                    : "px-3 py-1 text-xs"
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}

        {/* 후속 메시지 */}
        {message.followup && (
          <p
            className={`text-foreground/50 border-t border-card-border/50 leading-relaxed ${
              compact ? "mt-2 pt-2 text-[10px]" : "mt-3 pt-3 text-xs"
            }`}
          >
            {message.followup}
          </p>
        )}
      </div>
    </div>
  );
}

export function TypingIndicator({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex justify-start anim-fade-up">
      <div
        className={`bg-card-bg border border-card-border rounded-2xl rounded-bl-md flex items-center gap-1.5 ${
          compact ? "px-3 py-2" : "px-4 py-3"
        }`}
      >
        <span className="typing-dot" />
        <span className="typing-dot" />
        <span className="typing-dot" />
      </div>
    </div>
  );
}

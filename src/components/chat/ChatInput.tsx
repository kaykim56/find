"use client";

import { useState, useRef, useCallback } from "react";
import { useTypingPlaceholder } from "@/hooks/useTypingPlaceholder";

interface ChatInputProps {
  onSend: (message: string) => void;
  disabled?: boolean;
  placeholder?: string;
  compact?: boolean;
  animatePlaceholder?: boolean;
  typingExamples?: string[];
}

export default function ChatInput({
  onSend,
  disabled = false,
  placeholder = "직무, 회사, 조건 등 자유롭게 입력하세요",
  compact = false,
  animatePlaceholder = false,
  typingExamples,
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 타이핑 애니메이션: 값이 비어있고 포커스 안 됐을 때만 동작
  const isAnimating = animatePlaceholder && !focused && value.length === 0;
  const typingText = useTypingPlaceholder(isAnimating, typingExamples);

  // 애니메이션 중에는 타이핑 텍스트, 포커스 시에는 placeholder 없이 깨끗하게
  const displayPlaceholder = isAnimating
    ? typingText
    : focused
      ? ""
      : placeholder;

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setValue("");
    if (inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, [value, disabled, onSend]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setValue(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, compact ? 80 : 120) + "px";
  };

  return (
    <div
      className={`flex items-end gap-2 border border-card-border rounded-2xl bg-card-bg/80 backdrop-blur-sm transition-all focus-within:border-foreground/20 ${
        compact ? "p-2" : "p-3 sm:p-4"
      }`}
    >
      <textarea
        ref={inputRef}
        value={value}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={displayPlaceholder}
        disabled={disabled}
        rows={1}
        className={`flex-1 resize-none bg-transparent border-none outline-none text-foreground/90 placeholder:text-foreground/30 leading-relaxed ${
          compact ? "text-sm" : "text-sm sm:text-base"
        }`}
        style={{ minHeight: compact ? "24px" : "28px" }}
      />
      <button
        type="button"
        onClick={handleSend}
        disabled={disabled || !value.trim()}
        className={`shrink-0 rounded-xl bg-foreground text-background font-medium transition-all disabled:opacity-20 hover:opacity-85 ${
          compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-sm"
        }`}
      >
        <svg
          width={compact ? 14 : 16}
          height={compact ? 14 : 16}
          viewBox="0 0 16 16"
          fill="none"
        >
          <path
            d="M3 8h10M9 4l4 4-4 4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

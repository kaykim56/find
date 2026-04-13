"use client";

import { useState, useEffect, useRef } from "react";

const EXAMPLES = [
  "프론트엔드 개발자 서울",
  "쿠팡 물류 채용",
  "마케팅 연봉 4000 이상",
  "판교 스타트업 백엔드",
  "신입 총무 서울",
  "네이버 디자이너",
];

const TYPE_SPEED = 80;     // 타이핑 속도 (ms/글자)
const PAUSE_AFTER = 2000;  // 완성 후 멈춤
const DELETE_SPEED = 40;   // 지우기 속도
const PAUSE_BETWEEN = 500; // 지운 후 다음 시작 전

/**
 * 입력창 플레이스홀더에 예시 텍스트가 타이핑되는 효과.
 * 포커스 중이거나 disabled면 빈 문자열 반환 (기본 placeholder로 전환).
 * customExamples가 주어지면 기본 EXAMPLES 대신 사용.
 */
export function useTypingPlaceholder(
  active: boolean = true,
  customExamples?: string[]
): string {
  const [text, setText] = useState("");
  const idxRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 배열 참조 안정화: JSON 직렬화로 실제 내용이 바뀔 때만 effect 재실행
  const examplesKey = customExamples ? JSON.stringify(customExamples) : "";

  useEffect(() => {
    if (!active) {
      setText("");
      return;
    }

    const list = examplesKey ? (JSON.parse(examplesKey) as string[]) : EXAMPLES;
    let cancelled = false;

    async function loop() {
      while (!cancelled) {
        const example = list[idxRef.current % list.length];

        // 타이핑
        for (let i = 0; i <= example.length; i++) {
          if (cancelled) return;
          setText(example.slice(0, i));
          await delay(TYPE_SPEED);
        }

        // 완성 후 멈춤
        await delay(PAUSE_AFTER);

        // 지우기
        for (let i = example.length; i >= 0; i--) {
          if (cancelled) return;
          setText(example.slice(0, i));
          await delay(DELETE_SPEED);
        }

        await delay(PAUSE_BETWEEN);
        idxRef.current++;
      }
    }

    loop();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [active, examplesKey]);

  return text;
}

function delay(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

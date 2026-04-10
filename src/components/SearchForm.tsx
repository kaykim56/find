"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";

const REGIONS = [
  "서울", "인천", "수원", "판교", "분당", "강남", "송파", "서초",
  "부산", "대구", "대전", "광주", "성남", "용인", "고양",
];

const EXAMPLES = [
  "마케팅 경력 2년 연봉 4000만원 이상",
  "디자이너 리모트 가능",
  "데이터 분석가 연봉 5000 판교",
  "물류 사무직 인천 신입",
  "영업관리 부산 3500만원",
  "서울 카페 알바 주말",
  "회계 경력직 강남 6000",
  "콘텐츠 기획자 야근 없는",
];

function useTypingPlaceholder() {
  const [text, setText] = useState("");
  const [isActive, setIsActive] = useState(true);
  const rafRef = useRef<number | null>(null);
  const stateRef = useRef({ idx: 0, charPos: 0, phase: "typing" as "typing" | "pause" | "deleting" | "gap" });
  const lastTickRef = useRef(0);

  const stop = useCallback(() => setIsActive(false), []);
  const start = useCallback(() => setIsActive(true), []);

  useEffect(() => {
    if (!isActive) return;

    const s = stateRef.current;
    const TYPING_MS = 80;
    const PAUSE_MS = 1500;
    const DELETE_MS = 35;
    const GAP_MS = 400;

    const tick = (now: number) => {
      const elapsed = now - lastTickRef.current;
      const example = EXAMPLES[s.idx];

      if (s.phase === "typing") {
        if (elapsed >= TYPING_MS) {
          lastTickRef.current = now;
          s.charPos++;
          setText(example.slice(0, s.charPos));
          if (s.charPos >= example.length) s.phase = "pause";
        }
      } else if (s.phase === "pause") {
        if (elapsed >= PAUSE_MS) {
          lastTickRef.current = now;
          s.phase = "deleting";
        }
      } else if (s.phase === "deleting") {
        if (elapsed >= DELETE_MS) {
          lastTickRef.current = now;
          s.charPos--;
          setText(example.slice(0, s.charPos));
          if (s.charPos <= 0) s.phase = "gap";
        }
      } else if (s.phase === "gap") {
        if (elapsed >= GAP_MS) {
          lastTickRef.current = now;
          s.idx = (s.idx + 1) % EXAMPLES.length;
          s.charPos = 0;
          s.phase = "typing";
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    lastTickRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [isActive]);

  return { placeholder: text, stop, start, isActive };
}

function parseQuery(query: string): { role: string; salary: string; region: string } {
  const salaryMatch = query.match(/(\d{3,5})/);
  const salary = salaryMatch ? salaryMatch[1] : "3000";

  const region = REGIONS.find((r) => query.includes(r)) ?? "서울";

  const role = query
    .replace(/\d{3,5}만?원?/, "")
    .replace(region, "")
    .replace(/[·•,\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim() || query.trim();

  return { role, salary, region };
}

export default function SearchForm() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const { placeholder, stop, start } = useTypingPlaceholder();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    const { role, salary, region } = parseQuery(query);
    const params = new URLSearchParams({ role, salary, region });
    router.push(`/report?${params.toString()}`);
  };

  const handleFocus = () => {
    setFocused(true);
    stop();
  };

  const handleBlur = () => {
    if (!query.trim()) {
      setFocused(false);
      start();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full">
      <div className="search-bar">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={focused ? "직무 · 지역 · 희망연봉" : placeholder}
          onFocus={handleFocus}
          onBlur={handleBlur}
          autoComplete="off"
        />
        <button type="submit" style={{ background: "none", border: "none", padding: 0, cursor: "pointer", flexShrink: 0, display: "flex", alignItems: "center" }}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ color: "#0a0a0a" }}
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
        </button>
      </div>
    </form>
  );
}

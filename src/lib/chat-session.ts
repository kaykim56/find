import type { MatchResult } from "./jobs";

// ── 메시지 타입 ──
export interface ChatChip {
  label: string;
  value: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  chips?: ChatChip[];
  results?: MatchResult[];
  followup?: string;
  timestamp: number;
}

// ── 대화 상태 ──
export type ChatPhase = "landing" | "loading" | "results" | "clarify";

export interface ChatState {
  messages: ChatMessage[];
  phase: ChatPhase;
  latestResults: MatchResult[];
}

// ── ID 생성 ──
let counter = 0;
export function generateId(): string {
  return `msg_${Date.now()}_${counter++}`;
}

// ── 유저 메시지 생성 ──
export function createUserMessage(content: string): ChatMessage {
  return {
    id: generateId(),
    role: "user",
    content,
    timestamp: Date.now(),
  };
}

// ── AI 메시지 생성 ──
export function createAssistantMessage(
  content: string,
  extras?: {
    chips?: ChatChip[];
    results?: MatchResult[];
    followup?: string;
  }
): ChatMessage {
  return {
    id: generateId(),
    role: "assistant",
    content,
    chips: extras?.chips,
    results: extras?.results,
    followup: extras?.followup,
    timestamp: Date.now(),
  };
}

// ── 최근 대화 저장/로드 (localStorage) ──
const RECENT_KEY = "find.recentChats.v2";
const MAX_RECENT = 20;

export interface RecentChat {
  title: string;       // 결정론적 제목 (roles + companies + regions)
  tags: string[];      // intent 기반 태그 칩
  query: string;       // 원래 검색어
  resultCount: number;
  timestamp: number;
}

/**
 * Intent 기반으로 제목을 결정론적으로 생성.
 * LLM 없이 roles/companies/regions 조합 → "쿠팡 · 마케팅 · 서울"
 */
export function makeTitleFromIntent(intent: {
  roles?: string[];
  companies?: string[];
  regions?: string[];
}): string {
  const parts = [
    ...(intent.companies ?? []).slice(0, 1),
    ...(intent.roles ?? []).slice(0, 1),
    ...(intent.regions ?? []).slice(0, 1),
  ].filter(Boolean);
  return parts.join(" · ") || "공고 검색";
}

/** Intent에서 표시용 태그 추출 */
export function extractTags(intent: {
  roles?: string[];
  companies?: string[];
  regions?: string[];
  experience?: string | null;
  extras?: string[];
}): string[] {
  const tags: string[] = [];
  for (const r of (intent.roles ?? []).slice(0, 2)) tags.push(r);
  for (const c of (intent.companies ?? []).slice(0, 1)) tags.push(c);
  for (const rg of (intent.regions ?? []).slice(0, 1)) tags.push(rg);
  if (intent.experience) tags.push(intent.experience);
  for (const e of (intent.extras ?? []).slice(0, 1)) tags.push(e);
  // 중복 제거
  return [...new Set(tags)].slice(0, 5);
}

export function saveRecentChat(params: {
  query: string;
  resultCount: number;
  intent?: {
    roles?: string[];
    companies?: string[];
    regions?: string[];
    experience?: string | null;
    extras?: string[];
  };
}): void {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const list: RecentChat[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter(
      (r) => r.query.toLowerCase() !== params.query.toLowerCase()
    );
    const title = params.intent
      ? makeTitleFromIntent(params.intent)
      : params.query;
    const tags = params.intent ? extractTags(params.intent) : [];
    filtered.unshift({
      title,
      tags,
      query: params.query,
      resultCount: params.resultCount,
      timestamp: Date.now(),
    });
    localStorage.setItem(
      RECENT_KEY,
      JSON.stringify(filtered.slice(0, MAX_RECENT))
    );
  } catch {
    /* ignore */
  }
}

export function getRecentChats(): RecentChat[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// ── API 호출 히스토리를 LLM용 메시지 배열로 변환 ──
export function toApiMessages(
  messages: ChatMessage[]
): { role: "user" | "assistant"; content: string }[] {
  return messages
    .filter((m) => m.content.trim().length > 0)
    .map((m) => ({
      role: m.role,
      content: m.content,
    }));
}

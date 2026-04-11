// 리포트 페이지가 fetch한 매칭 결과를 sessionStorage에 보관하고,
// 상세 페이지(/jobs/[id])가 id로 단건 조회할 수 있게 한다.
// sessionStorage를 쓰는 이유: 탭 단위 격리 + 뒤로가기 보존 + 새로고침 유지.

import type { MatchResult } from "./jobs";

const KEY = "find.jobResults.v1";

interface StoredResults {
  results: MatchResult[];
  query: { role: string; salary: string; region: string };
  ts: number;
}

export function saveJobResults(
  results: MatchResult[],
  query: { role: string; salary: string; region: string }
): void {
  if (typeof window === "undefined") return;
  try {
    const data: StoredResults = { results, query, ts: Date.now() };
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* ignore */
  }
}

export function getJobById(id: string): MatchResult | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredResults;
    return parsed.results.find((r) => r.job.id === id) ?? null;
  } catch {
    return null;
  }
}

export function getStoredQuery(): StoredResults["query"] | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredResults;
    return parsed.query;
  } catch {
    return null;
  }
}

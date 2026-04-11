// localStorage 기반 이력서 저장소.
// 나중에 Supabase로 옮길 때 내부 구현만 교체하면 되도록 얇은 래퍼로 둔다.

const KEY = "find.savedResume.v1";

export interface SavedResume {
  text: string;
  savedAt: string;
  source: "file" | "text";
  fileName?: string;
}

export function saveResume(input: {
  text: string;
  source: "file" | "text";
  fileName?: string;
}): void {
  if (typeof window === "undefined") return;
  const data: SavedResume = {
    text: input.text,
    savedAt: new Date().toISOString(),
    source: input.source,
    fileName: input.fileName,
  };
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* quota 초과 등 — 조용히 무시 */
  }
}

export function getResume(): SavedResume | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedResume;
    if (typeof parsed.text !== "string" || parsed.text.trim().length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearResume(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function hasResume(): boolean {
  return getResume() !== null;
}

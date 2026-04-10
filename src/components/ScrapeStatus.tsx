"use client";

import { useEffect, useState } from "react";

interface StatusData {
  hasCached: boolean;
  total: number;
  rawCount: number;
  timestamp: number;
  scraping: boolean;
  progress: string[];
  lastError: string;
  expired: boolean;
}

export default function ScrapeStatus() {
  const [status, setStatus] = useState<StatusData | null>(null);
  const [loading, setLoading] = useState(false);

  async function fetchStatus() {
    try {
      const res = await fetch("/api/scrape");
      const data = await res.json();
      setStatus(data);
    } catch {
      // 무시
    }
  }

  useEffect(() => {
    fetchStatus();
    // 스크래핑 중이면 2초마다 폴링
    const id = setInterval(() => {
      if (status?.scraping) fetchStatus();
    }, 2000);
    return () => clearInterval(id);
  }, [status?.scraping]);

  async function triggerScrape() {
    setLoading(true);
    try {
      await fetch("/api/scrape", { method: "POST" });
      await fetchStatus();
    } finally {
      setLoading(false);
    }
  }

  if (!status) return null;

  if (status.scraping) {
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
          <span className="text-xs" style={{ color: "#888" }}>
            공고 수집 중...
          </span>
        </div>
        {status.progress.map((p, i) => (
          <p key={i} className="text-xs" style={{ color: "#666", paddingLeft: "1rem" }}>
            {p}
          </p>
        ))}
      </div>
    );
  }

  if (status.hasCached) {
    const date = new Date(status.timestamp);
    return (
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-xs" style={{ color: "#666" }}>
          ✓ 실시간 공고 {status.total.toLocaleString()}개 준비됨 ·{" "}
          {date.toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })} 기준
        </span>
        <button
          onClick={triggerScrape}
          disabled={loading}
          className="text-xs"
          style={{ color: "#888", background: "none", border: "none", cursor: "pointer", textDecoration: "underline", padding: 0 }}
        >
          새로고침
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="text-xs" style={{ color: "#666" }}>
        {status.lastError ? "⚠ 수집 실패" : "공고 데이터 없음"}
      </span>
      <button
        onClick={triggerScrape}
        disabled={loading}
        className="text-xs px-3 py-1 rounded-full"
        style={{
          background: "rgba(108,92,231,0.15)",
          color: "#a29bfe",
          border: "1px solid rgba(108,92,231,0.3)",
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "시작 중..." : "실시간 공고 수집하기"}
      </button>
    </div>
  );
}

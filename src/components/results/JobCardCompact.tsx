"use client";

import Link from "next/link";
import type { MatchResult } from "@/lib/jobs";

interface JobCardCompactProps {
  result: MatchResult;
  rank: number;
}

function cleanSalary(salary: string | undefined | null): string {
  if (!salary) return "";
  return salary
    .replace(/\(주\s*\d+\s*시간\)[\s\S]*/i, "")
    .replace(/상세\s*근무[\s\S]*/i, "")
    .replace(/최저임금[\s\S]*/i, "")
    .replace(/\(단[\s\S]*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default function JobCardCompact({ result, rank }: JobCardCompactProps) {
  const { job } = result;
  const sources = job.sources ?? (job.source ? [job.source] : []);

  return (
    <Link
      href={`/jobs/${encodeURIComponent(job.id)}`}
      className="block group"
    >
      <div className="rounded-xl border border-card-border bg-card-bg p-4 transition-all hover:border-foreground/20 hover:bg-card-bg/80 space-y-2.5">
        {/* 상단: 순위 + 소스 */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-foreground/30 font-mono">
              #{rank}
            </span>
            {sources.map((src) => (
              <span
                key={src}
                className="px-1.5 py-0.5 text-[9px] font-bold rounded uppercase tracking-wider bg-foreground/8 text-foreground/50"
              >
                {src === "wanted"
                  ? "원티드"
                  : src === "jobplanet"
                    ? "잡플래닛"
                    : src === "incruit"
                      ? "인크루트"
                      : src}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-foreground/25 group-hover:text-foreground/50 transition-colors">
            상세 보기 →
          </span>
        </div>

        {/* 제목 + 회사 */}
        <div>
          <h3 className="text-sm font-semibold text-foreground/90 leading-snug group-hover:text-foreground transition-colors line-clamp-2">
            {job.title}
          </h3>
          <p className="text-xs text-foreground/50 mt-0.5">
            {job.company} · {job.location}
          </p>
        </div>

        {/* 급여 + 고용형태 + 태그 */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2 py-0.5 text-[11px] rounded-md bg-success/10 text-success font-medium">
            {cleanSalary(job.salary) || "급여 협의"}
          </span>
          <span className="px-2 py-0.5 text-[11px] rounded-md bg-foreground/5 text-foreground/60">
            {job.type}
          </span>
          {job.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 text-[10px] rounded bg-card-border/50 text-foreground/40"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* 외부 링크 (원문) */}
        {job.url && job.url !== "#" && (
          <div className="pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                window.open(job.url, "_blank", "noopener,noreferrer");
              }}
              className="text-[10px] text-foreground/30 hover:text-foreground/60 underline transition-colors cursor-pointer bg-transparent border-none p-0"
            >
              원문 공고 보기 ↗
            </button>
          </div>
        )}
      </div>
    </Link>
  );
}

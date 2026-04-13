"use client";

import type { MatchResult } from "@/lib/jobs";
import { saveJobResults } from "@/lib/job-session";
import { useEffect } from "react";
import JobCardCompact from "./JobCardCompact";

interface JobResultsPanelProps {
  results: MatchResult[];
  query?: string;
}

export default function JobResultsPanel({
  results,
  query,
}: JobResultsPanelProps) {
  // /jobs/[id] 상세 페이지에서 쓸 수 있도록 sessionStorage에 저장
  useEffect(() => {
    if (results.length > 0) {
      saveJobResults(results, {
        role: query ?? "",
        salary: "",
        region: "",
      });
    }
  }, [results, query]);

  if (results.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center py-20 anim-fade-up">
        <div className="space-y-2">
          <p className="text-foreground/40 text-sm">
            조건에 맞는 공고가 없어요.
          </p>
          <p className="text-foreground/25 text-xs">
            채팅에서 조건을 바꿔보세요.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* 결과 헤더 */}
      <div className="mb-5 flex items-baseline justify-between">
        <h2 className="text-sm font-medium text-foreground/70">
          공고{" "}
          <span className="text-foreground/90 font-bold">{results.length}</span>
          개
        </h2>
      </div>

      {/* 카드 리스트 */}
      <div className="space-y-3 anim-stagger">
        {results.map((result, idx) => (
          <JobCardCompact
            key={result.job.id}
            result={result}
            rank={idx + 1}
          />
        ))}
      </div>
    </div>
  );
}

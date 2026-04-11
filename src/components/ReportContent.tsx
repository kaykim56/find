"use client";

import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { MatchResult } from "@/lib/jobs";
import { saveJobResults } from "@/lib/job-session";
import PaymentModal from "./PaymentModal";

export default function ReportContent() {
  const searchParams = useSearchParams();
  const role = searchParams.get("role") || "";
  const salary = searchParams.get("salary") || "";
  const region = searchParams.get("region") || "";

  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [showPayment, setShowPayment] = useState(false);
  // BM(결제 잠금) 기능 임시 비활성화 — 모든 순위 공개
  const [unlocked, setUnlocked] = useState(true);
  const [dataSource, setDataSource] = useState<"real" | "mock">("mock");
  const [totalJobs, setTotalJobs] = useState(0);

  useEffect(() => {
    async function fetchResults() {
      try {
        const res = await fetch("/api/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role, salary, region }),
        });
        const data = await res.json();
        const matched: MatchResult[] = data.results || [];
        // 시급(hourly) 공고는 연봉 공고 뒤로 밀기 — 기존 점수 순서는 그룹 내에서 유지
        const sorted = [...matched].sort((a, b) => {
          const ah = isHourlyWage(a.job.salary) ? 1 : 0;
          const bh = isHourlyWage(b.job.salary) ? 1 : 0;
          return ah - bh;
        });
        setResults(sorted);
        setDataSource(data.dataSource ?? "mock");
        setTotalJobs(data.totalJobs ?? 0);
        // 상세 페이지에서 id로 단건 조회할 수 있도록 세션에 저장
        saveJobResults(matched, { role, salary, region });
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }
    fetchResults();
  }, [role, salary, region]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin mx-auto" />
          <p className="text-foreground/50">매칭 결과를 분석하고 있습니다...</p>
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="text-center py-20">
        <p className="text-xl text-foreground/50">매칭되는 공고가 없습니다.</p>
        <a href="/" className="mt-4 inline-block text-accent-light underline">
          다시 검색하기
        </a>
      </div>
    );
  }

  const topResult = results[0];
  const freeResults = results.slice(1, 3);
  const lockedResults = results.slice(3);
  const avgSalaryJump =
    results.length > 0
      ? Math.round(
          results.reduce((sum, r) => sum + Math.max(0, r.salaryJumpPercent), 0) /
            results.length
        )
      : 0;

  return (
    <div className="space-y-8">
      {/* Summary header */}
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold">
          <span className="gradient-text">{role}</span> 맞춤 리포트
        </h1>
        <p className="text-foreground/40 text-sm">
          {region} | 희망 {Number(salary).toLocaleString()}만원
        </p>
        {dataSource === "real" ? (
          <p className="text-xs text-success/70">
            ✓ 실시간 공고 {totalJobs.toLocaleString()}개 기반 (원티드·잡플래닛·인크루트)
          </p>
        ) : (
          <p className="text-xs text-warning/60">
            샘플 데이터 · <a href="/api/scrape" className="underline" onClick={async (e) => { e.preventDefault(); await fetch("/api/scrape", { method: "POST" }); alert("공고 수집을 시작했습니다. 1~2분 후 다시 검색해주세요."); }}>실시간 공고 수집하기</a>
          </p>
        )}
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <div className="job-card rounded-xl bg-card-bg p-3 sm:p-4 text-center">
          <div className="text-2xl font-bold text-accent-light">
            {results.length}
          </div>
          <div className="text-xs text-foreground/40 mt-1">매칭 공고</div>
        </div>
        <div className="job-card rounded-xl bg-card-bg p-3 sm:p-4 text-center">
          <div className="text-2xl font-bold text-success">
            {topResult.score}점
          </div>
          <div className="text-xs text-foreground/40 mt-1">최고 매칭률</div>
        </div>
        <div className="job-card rounded-xl bg-card-bg p-3 sm:p-4 text-center">
          <div className="text-2xl font-bold text-warning">
            +{avgSalaryJump}%
          </div>
          <div className="text-xs text-foreground/40 mt-1">평균 연봉 상승</div>
        </div>
      </div>

      {/* #1~3 Results - Free */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-success/20 text-success text-xs font-bold rounded-full">
            1~3순위
          </span>
          <span className="text-xs text-foreground/30">무료 공개</span>
        </div>
        {[topResult, ...freeResults].map((result, idx) => (
          <div key={result.job.id} className="job-card rounded-2xl bg-card-bg p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className="text-xs text-foreground/40 font-mono">#{idx + 1}</span>
                  {(result.job.sources ?? (result.job.source ? [result.job.source] : [])).map((src) => (
                    <SourceBadge key={src} source={src} />
                  ))}
                </div>
                <h2 className="text-xl font-bold text-foreground/90">
                  <Link href={`/jobs/${encodeURIComponent(result.job.id)}`} className="hover:text-accent-light transition-colors">
                    {result.job.title}
                  </Link>
                </h2>
                <p className="text-sm text-foreground/50">
                  {result.job.company}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-bold text-accent-light">
                  {result.score}점
                </div>
                <div className="text-xs text-foreground/30">매칭률</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-1 text-xs rounded-lg bg-accent/10 text-accent-light">
                {result.job.location}
              </span>
              <span className="px-2 py-1 text-xs rounded-lg bg-success/10 text-success">
                {cleanSalaryDisplay(result.job.salary)}
              </span>
              <span className="px-2 py-1 text-xs rounded-lg bg-warning/10 text-warning">
                {result.job.type}
              </span>
            </div>

            {result.job.description && (
              <p className="text-sm text-foreground/60">{result.job.description}</p>
            )}

            <div className="flex flex-wrap gap-1.5">
              {result.job.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 text-xs rounded bg-card-border/50 text-foreground/50"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* 추가 소스 링크 */}
            {(result.job.additionalUrls ?? []).length > 0 && (
              <div className="flex flex-wrap gap-2">
                {(result.job.additionalUrls ?? []).map((extra) => (
                  <a
                    key={extra.source}
                    href={extra.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-foreground/40 underline hover:text-accent-light"
                  >
                    {sourceLabel(extra.source)} 공고 보기
                  </a>
                ))}
              </div>
            )}

            {result.salaryJumpPercent > 0 && (
              <div className="p-3 rounded-xl bg-success/5 border border-success/20">
                <p className="text-sm text-success">
                  유사 스펙 대비 최대{" "}
                  <span className="font-bold text-lg">
                    +{result.salaryJumpPercent}%
                  </span>{" "}
                  연봉 상승 가능
                </p>
              </div>
            )}

            {result.job.missingSkills.length > 0 && (
              <div className="p-3 rounded-xl bg-warning/5 border border-warning/20">
                <p className="text-xs text-warning/70 mb-2">
                  이 스킬을 보완하면 합격률이 올라갑니다
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {result.job.missingSkills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 text-xs rounded bg-warning/10 text-warning"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
                <a
                  href="#courses"
                  className="inline-block mt-2 text-xs text-accent-light underline"
                >
                  추천 강의 보기
                </a>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <Link
                href={`/jobs/${encodeURIComponent(result.job.id)}`}
                className="px-4 py-2 text-xs sm:text-sm rounded-lg glow-btn text-white font-medium"
              >
                AI 상세 분석 보기
              </Link>
              {result.job.url && result.job.url !== "#" && (
                <a
                  href={result.job.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 text-xs sm:text-sm rounded-lg border border-card-border text-foreground/60 hover:text-foreground/80 hover:border-foreground/40 transition-colors"
                >
                  원문 공고 보기 ↗
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Locked Results 2-10 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 bg-accent/20 text-accent-light text-xs font-bold rounded-full">
              4~{results.length}순위
            </span>
            {!unlocked && (
              <span className="text-xs text-foreground/30">잠금 상태</span>
            )}
          </div>
          {!unlocked && (
            <button
              onClick={() => setShowPayment(true)}
              className="px-3 sm:px-4 py-1.5 text-[10px] sm:text-xs rounded-full glow-btn text-white font-medium pulse-cta whitespace-nowrap"
            >
              전체 리포트 잠금 해제 9,900원
            </button>
          )}
        </div>

        <div className="space-y-3 relative">
          {lockedResults.map((result, idx) => (
            <div
              key={result.job.id}
              className={`job-card rounded-2xl bg-card-bg p-5 ${
                !unlocked ? "blur-lock" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs text-foreground/30 font-mono">
                      #{idx + 4}
                    </span>
                    {(result.job.sources ?? (result.job.source ? [result.job.source] : [])).map((src) => (
                      <SourceBadge key={src} source={src} />
                    ))}
                  </div>
                  <h3 className="font-bold text-foreground/90">
                    <Link href={`/jobs/${encodeURIComponent(result.job.id)}`} className="hover:text-accent-light transition-colors">
                      {result.job.title}
                    </Link>
                  </h3>
                  <p className="text-sm text-foreground/50">
                    {result.job.company} &middot; {result.job.location}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    <span className="px-2 py-0.5 text-xs rounded-lg bg-success/10 text-success">
                      {cleanSalaryDisplay(result.job.salary)}
                    </span>
                    <span className="px-2 py-0.5 text-xs rounded-lg bg-warning/10 text-warning">
                      {result.job.type}
                    </span>
                    {result.salaryJumpPercent > 0 && (
                      <span className="px-2 py-0.5 text-xs rounded-lg bg-accent/10 text-accent-light">
                        +{result.salaryJumpPercent}% 연봉 상승
                      </span>
                    )}
                  </div>
                  {(result.job.additionalUrls ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {(result.job.additionalUrls ?? []).map((extra) => (
                        <a
                          key={extra.source}
                          href={extra.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-foreground/40 underline hover:text-accent-light"
                        >
                          {sourceLabel(extra.source)} 공고 보기
                        </a>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <div className="text-lg font-bold text-accent-light">
                    {result.score}점
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Overlay for locked state */}
          {!unlocked && lockedResults.length > 0 && (
            <div className="absolute inset-0 flex items-center justify-center rounded-2xl">
              <div className="text-center space-y-4 bg-background/80 backdrop-blur-sm rounded-2xl p-5 sm:p-8 border border-card-border">
                <div className="text-4xl">&#128274;</div>
                <p className="text-foreground/70 font-medium">
                  4순위부터 {lockedResults.length}개 공고가 잠겨있습니다
                </p>
                <p className="text-sm text-foreground/40">
                  유사 스펙 대비 평균{" "}
                  <span className="text-warning font-bold">
                    +{avgSalaryJump}%
                  </span>{" "}
                  연봉 상승 가능
                </p>
                <button
                  onClick={() => setShowPayment(true)}
                  className="px-6 py-3 rounded-xl glow-btn text-white font-bold pulse-cta"
                >
                  9,900원으로 전체 보기
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Affiliate courses section */}
      <div id="courses" className="space-y-4 pt-4">
        <h2 className="text-lg font-bold text-foreground/80">
          합격률을 높여줄 추천 강의
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {getAllMissingSkills(results).map((skill) => (
            <div
              key={skill}
              className="job-card rounded-xl bg-card-bg p-4 flex items-center justify-between"
            >
              <div>
                <p className="font-medium text-sm text-foreground/80">
                  {skill} 마스터 클래스
                </p>
                <p className="text-xs text-foreground/40 mt-0.5">
                  실무 중심 온라인 강의
                </p>
              </div>
              <span className="px-3 py-1.5 text-xs rounded-lg bg-accent/10 text-accent-light font-medium shrink-0">
                강의 보기
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="text-center py-8">
        <a
          href="/"
          className="text-sm text-foreground/30 hover:text-foreground/50 transition-colors"
        >
          &#8592; 다시 검색하기
        </a>
      </div>

      {showPayment && (
        <PaymentModal
          onClose={() => setShowPayment(false)}
          onSuccess={() => {
            setUnlocked(true);
            setShowPayment(false);
          }}
        />
      )}
    </div>
  );
}

function isHourlyWage(salary: string | undefined | null): boolean {
  if (!salary) return false;
  return /시급|시간급|\/\s*시간|per\s*hour|hourly/i.test(salary);
}

/**
 * 사람인 등 일부 스크래퍼가 salary 필드에 최저임금 안내·주 근무시간 등
 * 장문의 부가 설명을 포함하는 경우를 제거해 핵심 금액만 남긴다.
 * 예: "연봉 3,232 만원 (주 40시간) 상세근무 시간 주 40시간 기준 최저임금은..."
 *   → "연봉 3,232 만원"
 */
function cleanSalaryDisplay(salary: string | undefined | null): string {
  if (!salary) return "";
  return salary
    .replace(/\(주\s*\d+\s*시간\)[\s\S]*/i, "") // "(주 40시간) ..." 이후 절단
    .replace(/상세\s*근무[\s\S]*/i, "")           // "상세근무 시간..." 이후 절단
    .replace(/최저임금[\s\S]*/i, "")              // "최저임금은..." 이후 절단
    .replace(/\(단[\s\S]*/i, "")                  // "(단, 이는..." 이후 절단
    .replace(/\s+/g, " ")                         // 중복 공백 정리
    .trim();
}

function getAllMissingSkills(results: MatchResult[]): string[] {
  const skills = new Set<string>();
  results.forEach((r) => r.job.missingSkills.forEach((s) => skills.add(s)));
  return Array.from(skills).slice(0, 6);
}

function sourceLabel(source: string): string {
  const map: Record<string, string> = {
    wanted: "원티드",
    jobplanet: "잡플래닛",
    incruit: "인크루트",
  };
  return map[source] ?? source;
}

function SourceBadge({ source }: { source: string }) {
  const styles: Record<string, string> = {
    wanted: "bg-blue-500/15 text-blue-400",
    jobplanet: "bg-emerald-500/15 text-emerald-400",
    incruit: "bg-amber-500/15 text-amber-400",
  };
  const cls = styles[source] ?? "bg-foreground/10 text-foreground/50";
  return (
    <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded uppercase tracking-wide ${cls}`}>
      {sourceLabel(source)}
    </span>
  );
}

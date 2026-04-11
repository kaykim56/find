"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import type { MatchResult, Job } from "@/lib/jobs";
import { getJobById, getStoredQuery } from "@/lib/job-session";
import { getResume, type SavedResume } from "@/lib/resume-storage";

// ── 연봉 정보 분석 ──
// 공고 salaryMin/Max 상태에 따라 케이스로 분기한다.
// 모든 수치는 공고에 명시된 값만 사용. 연차별 선형 분할(가짜 주니어/시니어 split) 없음.
//
// range 케이스에서는 공고의 salary 범위 전체를 그대로 보여주고,
// 태그에서 파싱한 경력 요건(ExperienceBand)을 4단계 타임라인에 하이라이트로 표시.
import {
  extractExperienceBand as parseBand,
  overlapBands as overlapBandsLib,
  type ExperienceBand,
} from "@/lib/jobs";

interface CareerTier {
  label: string;
  years: string;
  band: { minYears: number; maxYears: number };
  applicable: boolean;
}

const CANONICAL_TIERS: { label: string; years: string; band: { minYears: number; maxYears: number } }[] = [
  { label: "신입", years: "0~1년", band: { minYears: 0, maxYears: 1 } },
  { label: "주니어", years: "2~3년", band: { minYears: 2, maxYears: 3 } },
  { label: "미들", years: "4~6년", band: { minYears: 4, maxYears: 6 } },
  { label: "시니어", years: "7년+", band: { minYears: 7, maxYears: Number.POSITIVE_INFINITY } },
];

type SalaryInfo =
  | {
      kind: "range";
      min: number;
      max: number;
      tiers: CareerTier[];
      jobBand: ExperienceBand | null; // 공고가 명시한 경력 (없으면 null)
    }
  | { kind: "ceiling"; max: number } // "~3,250만원" 상한만 제시
  | { kind: "floor"; min: number }   // "3,000만원~" 하한만 제시
  | { kind: "fixed"; value: number } // 단일값 고정
  | { kind: "none" };                // 협의/정보 없음

function analyzeSalary(job: Job): SalaryInfo {
  const hasMin = job.salaryMin > 0;
  const hasMax = job.salaryMax > 0;

  // 스크래퍼가 단일값으로만 저장하는 경우(min==max), 원본 salary 문자열의
  // `~` 위치나 "이상/이하" 표현으로 ceiling/floor를 재판단한다.
  const salaryStr = job.salary ?? "";
  const isCeilingStr = /~\s*\d/.test(salaryStr) || /이하/.test(salaryStr);
  const isFloorStr = /\d[^~]*~\s*$/.test(salaryStr) || /이상/.test(salaryStr);

  if (hasMin && hasMax && job.salaryMax > job.salaryMin) {
    const jobBand = parseBand(job.tags, job.title);
    const tiers: CareerTier[] = CANONICAL_TIERS.map((t) => {
      const tierBand: ExperienceBand = {
        minYears: t.band.minYears,
        maxYears: t.band.maxYears,
        kind: "range",
        label: t.years,
      };
      // jobBand가 null이면 "정보 없음" — 전 구간 applicable로 두되, UI에서 경고 표시
      const applicable = jobBand ? overlapBandsLib(tierBand, jobBand) : true;
      return { label: t.label, years: t.years, band: t.band, applicable };
    });
    return { kind: "range", min: job.salaryMin, max: job.salaryMax, tiers, jobBand };
  }
  if (hasMin && hasMax && job.salaryMin === job.salaryMax) {
    if (isCeilingStr) return { kind: "ceiling", max: job.salaryMax };
    if (isFloorStr) return { kind: "floor", min: job.salaryMin };
    return { kind: "fixed", value: job.salaryMin };
  }
  if (hasMax && !hasMin) return { kind: "ceiling", max: job.salaryMax };
  if (hasMin && !hasMax) return { kind: "floor", min: job.salaryMin };
  return { kind: "none" };
}

/**
 * 만원 단위 숫자를 한국어 연봉 표기로 변환.
 * - 10,000만원 이상은 "N억 N천만원" (예: 12,500 → "1억 2,500만원")
 * - 100만원 미만은 시급 환산 표시
 * - withApprox=true면 "약 " 접두어
 */
function formatSalary(manwon: number, withApprox: boolean = true): string {
  const prefix = withApprox ? "약 " : "";
  if (manwon < 100) return `${prefix}${(manwon * 10).toLocaleString()}만원`;
  if (manwon >= 10000) {
    const eok = Math.floor(manwon / 10000);
    const rest = manwon - eok * 10000;
    if (rest === 0) return `${prefix}${eok}억원`;
    return `${prefix}${eok}억 ${rest.toLocaleString()}만원`;
  }
  return `${prefix}${manwon.toLocaleString()}만원`;
}

// 기존 호출 호환용 alias
const formatKRW = (m: number) => formatSalary(m, true);

/** 공고 태그에서 경력 요건을 추출 (예: "경력2년↑", "신입", "경력무관") */
function extractExperience(tags: string[]): string | null {
  for (const t of tags) {
    if (/경력|신입|무관/.test(t)) return t;
  }
  return null;
}

// ── 유사 공고 연봉 분포 응답 타입 ──
interface SalaryDistributionStats {
  count: number;
  min: number;
  p25: number;
  median: number;
  p75: number;
  max: number;
  mean: number;
}
interface SimilarSalaryResponse {
  stats: SalaryDistributionStats | null;
  sampleSize: number;     // 이상치 제거 후 유효 샘플
  totalSimilar: number;   // 필터링 전 전체 유사 공고
  thisJobValue: number | null;
  percentile: number | null;
  meta: {
    role: string;
    region: string;
    poolSize: number;
    filters: {
      employmentType: string | null;
      experienceBand: boolean;
      tagOverlap: boolean;
    };
  };
}

// ── 합격률 JSON 파싱 (부분 파싱 허용) ──
interface MatchAnalysis {
  score: number;
  grade: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  suggestions: string[];
}

function tryParseAnalysis(text: string): MatchAnalysis | null {
  try {
    let raw = text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const s = raw.indexOf("{");
    const e = raw.lastIndexOf("}");
    if (s === -1 || e === -1) return null;
    raw = raw.slice(s, e + 1);
    const parsed = JSON.parse(raw);
    if (typeof parsed.score !== "number") return null;
    return {
      score: parsed.score,
      grade: parsed.grade ?? "",
      summary: parsed.summary ?? "",
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [],
      suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
    };
  } catch {
    return null;
  }
}

export default function JobDetailContent() {
  const params = useParams<{ id: string }>();
  const jobId = decodeURIComponent(params?.id ?? "");

  const [match, setMatch] = useState<MatchResult | null>(null);
  const [notFound, setNotFound] = useState(false);

  // AI 요약
  const [summary, setSummary] = useState("");
  const [summaryPhase, setSummaryPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [summaryError, setSummaryError] = useState("");
  const summaryStarted = useRef(false);

  // 이력서 & 합격률
  const [savedResume, setSavedResume] = useState<SavedResume | null>(null);
  const [analysisRaw, setAnalysisRaw] = useState("");
  const [analysisPhase, setAnalysisPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [analysisError, setAnalysisError] = useState("");
  const analysisStarted = useRef(false);

  // 유사 공고 연봉 분포
  const [similarData, setSimilarData] = useState<SimilarSalaryResponse | null>(null);
  const [similarPhase, setSimilarPhase] = useState<"idle" | "loading" | "done" | "error">("idle");
  const similarStarted = useRef(false);

  // 최초 마운트: sessionStorage에서 공고 로드, localStorage에서 이력서 확인
  useEffect(() => {
    if (!jobId) return;
    const found = getJobById(jobId);
    if (!found) {
      setNotFound(true);
      return;
    }
    setMatch(found);
    setSavedResume(getResume());
  }, [jobId]);

  // 공고 로드되면 AI 요약 스트리밍 시작
  useEffect(() => {
    if (!match || summaryStarted.current) return;
    summaryStarted.current = true;
    streamSummary(match.job);
  }, [match]);

  // 공고 로드되면 유사 공고 연봉 분포 fetch
  useEffect(() => {
    if (!match || similarStarted.current) return;
    similarStarted.current = true;
    fetchSimilarSalary(match.job);
  }, [match]);

  // 이력서 있고 공고 로드되면 합격률 분석 시작
  useEffect(() => {
    if (!match || !savedResume || analysisStarted.current) return;
    analysisStarted.current = true;
    streamAnalysis(match.job, savedResume.text);
  }, [match, savedResume]);

  async function streamSummary(job: Job) {
    setSummaryPhase("loading");
    setSummary("");
    try {
      const res = await fetch("/api/job/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "요약 생성 실패");
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const ev = JSON.parse(line.slice(6));
          if (ev.type === "delta") {
            full += ev.text;
            setSummary(full);
          } else if (ev.type === "done") {
            setSummaryPhase("done");
          } else if (ev.type === "error") {
            throw new Error(ev.error);
          }
        }
      }
      if (summaryPhase !== "done") setSummaryPhase("done");
    } catch (err) {
      setSummaryError((err as Error).message);
      setSummaryPhase("error");
    }
  }

  async function fetchSimilarSalary(job: Job) {
    setSimilarPhase("loading");
    try {
      const query = getStoredQuery();
      const res = await fetch("/api/job/similar-salary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job,
          role: query?.role ?? "",
          region: query?.region ?? "",
        }),
      });
      if (!res.ok) throw new Error("유사 공고 조회 실패");
      const data: SimilarSalaryResponse = await res.json();
      setSimilarData(data);
      setSimilarPhase("done");
    } catch {
      setSimilarPhase("error");
    }
  }

  async function streamAnalysis(job: Job, resumeText: string) {
    setAnalysisPhase("loading");
    setAnalysisRaw("");
    try {
      const res = await fetch("/api/job/match-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ job, resumeText }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "분석 실패");
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let full = "";
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const ev = JSON.parse(line.slice(6));
          if (ev.type === "delta") {
            full += ev.text;
            setAnalysisRaw(full);
          } else if (ev.type === "done") {
            setAnalysisPhase("done");
          } else if (ev.type === "error") {
            throw new Error(ev.error);
          }
        }
      }
      if (analysisPhase !== "done") setAnalysisPhase("done");
    } catch (err) {
      setAnalysisError((err as Error).message);
      setAnalysisPhase("error");
    }
  }

  // ── Render guards ──
  if (notFound) {
    return (
      <div className="text-center py-20 space-y-4">
        <p className="text-xl text-foreground/50">공고를 찾을 수 없습니다.</p>
        <p className="text-sm text-foreground/30">
          검색 결과가 만료되었거나 세션이 초기화되었습니다.
        </p>
        <Link href="/" className="inline-block text-accent-light underline text-sm">
          다시 검색하기
        </Link>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-10 h-10 border-4 border-accent/30 border-t-accent rounded-full animate-spin" />
      </div>
    );
  }

  const { job } = match;
  const salaryInfo = analyzeSalary(job);
  const analysis = tryParseAnalysis(analysisRaw);

  // 리포트로 돌아갈 때 원래 검색 쿼리를 복원 (없으면 홈으로 fallback)
  const storedQuery = getStoredQuery();
  const reportHref = storedQuery
    ? `/report?role=${encodeURIComponent(storedQuery.role)}&salary=${encodeURIComponent(storedQuery.salary)}&region=${encodeURIComponent(storedQuery.region)}`
    : "/";

  return (
    <div className="space-y-8">
      <div>
        <Link href={reportHref} className="text-xs text-foreground/40 hover:text-foreground/70">
          ← 리포트로 돌아가기
        </Link>
      </div>

      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {(job.sources ?? (job.source ? [job.source] : [])).map((src) => (
            <span
              key={src}
              className="px-1.5 py-0.5 text-[10px] font-bold rounded uppercase tracking-wide bg-foreground/10 text-foreground/60"
            >
              {src}
            </span>
          ))}
          <span className="px-2 py-0.5 text-xs rounded-lg bg-warning/10 text-warning">
            {job.type}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground/90">{job.title}</h1>
        <p className="text-foreground/60">
          {job.company} · {job.location}
        </p>
        <p className="text-lg text-success font-medium">{job.salary}</p>
        <div className="flex flex-wrap gap-1.5">
          {job.tags.map((t) => (
            <span key={t} className="px-2 py-0.5 text-xs rounded bg-card-border/50 text-foreground/50">
              #{t}
            </span>
          ))}
        </div>
      </header>

      {/* 합격률 분석 섹션 (이력서 있을 때) 또는 CTA */}
      <MatchAnalysisCard
        hasResume={!!savedResume}
        phase={analysisPhase}
        analysis={analysis}
        error={analysisError}
        savedResume={savedResume}
      />

      {/* 연봉 정보 */}
      <SalaryCard job={job} info={salaryInfo} />

      {/* 유사 공고 연봉 분포 (실제 데이터 집계) */}
      <SimilarSalaryCard phase={similarPhase} data={similarData} />

      {/* AI 요약 */}
      <SummaryCard phase={summaryPhase} text={summary} error={summaryError} />

      {/* 하단 원문 CTA */}
      {job.url && job.url !== "#" && (
        <div className="text-center py-4">
          <a
            href={job.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-6 py-3 rounded-xl glow-btn text-white font-bold"
          >
            원문 공고에서 지원하기 ↗
          </a>
        </div>
      )}
    </div>
  );
}

// ── 연봉 카드 (4가지 케이스 분기) ───────────────────
function SalaryCard({ job, info }: { job: Job; info: SalaryInfo }) {
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const experience = extractExperience(job.tags);

  const title = info.kind === "range" ? "💰 공고 연봉 범위" : "💰 연봉 정보";
  const badge = "공고 명시 데이터";

  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-foreground/90">{title}</h2>
        <span
          className={`px-2 py-0.5 text-[10px] rounded font-bold uppercase tracking-wide ${
            info.kind === "range"
              ? "bg-warning/15 text-warning"
              : "bg-accent/15 text-accent-light"
          }`}
        >
          {badge}
        </span>
      </div>

      {/* 공고 명시 원본 */}
      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-card-border/30 text-sm">
        <span className="text-foreground/40 text-xs">공고 명시</span>
        <span className="text-foreground/90 font-medium text-right">{job.salary}</span>
      </div>

      {/* 고용 조건 칩 */}
      <div className="flex flex-wrap gap-1.5">
        <span className="px-2 py-1 text-[11px] rounded-lg bg-warning/10 text-warning">
          {job.type}
        </span>
        {experience && (
          <span className="px-2 py-1 text-[11px] rounded-lg bg-accent/10 text-accent-light">
            {experience}
          </span>
        )}
        <span className="px-2 py-1 text-[11px] rounded-lg bg-foreground/5 text-foreground/60">
          {job.location}
        </span>
      </div>

      {/* 케이스별 본문 */}
      {info.kind === "range" && <RangeTiers info={info} />}
      {info.kind === "fixed" && <FixedDisplay value={info.value} />}
      {info.kind === "ceiling" && <BoundDisplay kind="ceiling" value={info.max} />}
      {info.kind === "floor" && <BoundDisplay kind="floor" value={info.min} />}
      {info.kind === "none" && <NegotiableDisplay />}

      <button
        type="button"
        onClick={() => setShowDisclaimer((v) => !v)}
        className="text-[11px] text-foreground/40 hover:text-foreground/70 underline"
      >
        {showDisclaimer ? "▲ 디스클레이머 접기" : "ⓘ 이 숫자는 어떻게 해석해야 하나요?"}
      </button>

      {showDisclaimer && (
        <div className="p-3 rounded-lg bg-warning/5 border border-warning/20 text-[11px] text-foreground/60 leading-relaxed space-y-1.5">
          {info.kind === "range" ? (
            <p>
              공고에 명시된 급여 범위(<b>{job.salary}</b>)를 그대로 표시합니다.
              4단계 경력 타임라인은 공고가 명시한 <b>요구 연차</b>에 해당하는
              구간만 하이라이트되며, 범위 내 숫자를 연차별로 쪼개지 않습니다.
            </p>
          ) : info.kind === "ceiling" ? (
            <p>
              이 공고는 상한만 제시됐습니다. 실제 시작 연봉은 회사 내부 기준이며
              공개되지 않습니다.
            </p>
          ) : info.kind === "floor" ? (
            <p>
              이 공고는 하한만 제시됐습니다. 실제 상한은 경력·협상에 따라 달라질
              수 있으며 공고에는 명시돼 있지 않습니다.
            </p>
          ) : info.kind === "fixed" ? (
            <p>
              이 공고는 단일 금액을 명시했습니다. 경력 인정·협상에 따라 조정될
              여지는 면접에서 확인해야 합니다.
            </p>
          ) : (
            <p>
              이 공고는 급여가 "협의"로 되어 있어 구체 수치가 제공되지 않습니다.
            </p>
          )}
          <p className="pt-1">실제 연봉과 다를 수 있는 이유:</p>
          <ul className="list-disc pl-4 space-y-0.5">
            <li>회사 내부 연봉 테이블이 공개되지 않음</li>
            <li>개인 스펙·경력 인정·협상에 따라 변동</li>
            <li>인센티브·스톡옵션·복지 항목 미포함</li>
          </ul>
          <p className="pt-1">정확한 연봉은 면접 단계에서 회사 인사팀에 직접 확인하세요.</p>
        </div>
      )}
    </section>
  );
}

function RangeTiers({
  info,
}: {
  info: Extract<SalaryInfo, { kind: "range" }>;
}) {
  const { min, max, tiers, jobBand } = info;
  const applicableCount = tiers.filter((t) => t.applicable).length;
  const bandLabel = jobBand
    ? jobBand.kind === "any"
      ? "경력무관"
      : jobBand.label
    : "연차 명시 없음";

  return (
    <div className="space-y-4">
      {/* 메인 범위 박스 — 공고 원본 숫자 그대로 */}
      <div className="rounded-xl border border-card-border/60 p-4 text-center space-y-1">
        <div className="text-[10px] text-foreground/40 uppercase tracking-wide">
          공고 명시 범위
        </div>
        <div className="text-2xl font-bold text-success">
          {formatSalary(min, false)} ~ {formatSalary(max, false)}
        </div>
        <div className="text-[11px] text-foreground/40">
          협상·경력 인정에 따라 이 범위 내에서 결정
        </div>
      </div>

      {/* 대상 경력 라벨 */}
      <div className="text-center text-xs">
        <span className="text-foreground/50">대상 경력: </span>
        <b
          className={
            jobBand
              ? "text-accent-light"
              : "text-warning"
          }
        >
          {bandLabel}
        </b>
      </div>

      {/* 4단계 타임라인 — 해당 연차만 하이라이트, 선형 분할 없음 */}
      <div className="grid grid-cols-4 gap-1.5">
        {tiers.map((t) => {
          const active = jobBand ? t.applicable : false;
          return (
            <div
              key={t.label}
              className={`rounded-lg border p-2 text-center transition-all ${
                active
                  ? "bg-accent/20 border-accent/60"
                  : "bg-card-border/10 border-card-border/40 opacity-50"
              }`}
            >
              <div
                className={`text-[11px] font-bold ${
                  active ? "text-accent-light" : "text-foreground/40"
                }`}
              >
                {t.label}
              </div>
              <div className="text-[9px] text-foreground/40 mt-0.5">
                {t.years}
              </div>
            </div>
          );
        })}
      </div>

      {!jobBand && (
        <p className="text-[11px] text-warning/80 text-center leading-relaxed">
          ⚠ 공고에 연차 요건이 명시돼 있지 않아 경력 대상 구간을 특정할 수 없습니다.
          범위만 참고하세요.
        </p>
      )}
      {jobBand && applicableCount > 0 && (
        <p className="text-[11px] text-foreground/40 text-center">
          위 범위는 <b className="text-foreground/60">{bandLabel}</b> 대상이며,
          다른 연차에는 해당되지 않습니다.
        </p>
      )}
    </div>
  );
}

function FixedDisplay({ value }: { value: number }) {
  return (
    <div className="rounded-xl border border-card-border/60 p-4 text-center space-y-1">
      <div className="text-[10px] text-foreground/40 uppercase tracking-wide">
        단일 명시 급여
      </div>
      <div className="text-2xl font-bold text-success">{formatKRW(value)}</div>
      <div className="text-[11px] text-foreground/40">연차별 분포 추정 불가</div>
    </div>
  );
}

function BoundDisplay({ kind, value }: { kind: "ceiling" | "floor"; value: number }) {
  const labelTop = kind === "ceiling" ? "공고 상한" : "공고 하한";
  const note =
    kind === "ceiling"
      ? "이 금액을 넘지 않는 범위에서 결정"
      : "이 금액 이상에서 시작";
  // Bound 케이스는 "~" 기호가 이미 범위를 표시하므로 "약" 접두어는 생략
  const display = formatSalary(value, false);
  return (
    <div className="rounded-xl border border-card-border/60 p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <div className="text-[10px] text-foreground/40 uppercase tracking-wide mb-1">
            {labelTop}
          </div>
          <div className="text-2xl font-bold text-success">
            {kind === "ceiling" ? "~ " : ""}
            {display}
            {kind === "floor" ? " ~" : ""}
          </div>
        </div>
        <div className="text-[11px] text-foreground/50 text-right max-w-[55%]">
          {note}
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-card-border/60 overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-success/60 to-accent-light"
          style={{
            width: "100%",
            marginLeft: kind === "floor" ? "auto" : undefined,
          }}
        />
      </div>
      <p className="text-[11px] text-foreground/45 leading-relaxed">
        {kind === "ceiling"
          ? "공고가 상한만 제시해 연차별 분포를 추정할 수 없습니다. 시작 연봉은 면접 협상 단계에서 확인 필요."
          : "공고가 하한만 제시해 상한이 열려 있습니다. 경력·성과에 따라 더 높은 오퍼가 가능할 수 있습니다."}
      </p>
    </div>
  );
}

function NegotiableDisplay() {
  return (
    <div className="rounded-xl border border-card-border/60 p-4 text-center space-y-2">
      <div className="text-2xl font-bold text-foreground/70">협의</div>
      <p className="text-[11px] text-foreground/50 leading-relaxed">
        공고에 구체 수치가 없습니다. 경력·면접 결과에 따라 결정되는 구조이며,
        시장 표준 수준은 면접 단계에서 확인하세요.
      </p>
    </div>
  );
}

// ── 유사 공고 연봉 분포 카드 (실제 데이터 집계) ─────────
function SimilarSalaryCard({
  phase,
  data,
}: {
  phase: "idle" | "loading" | "done" | "error";
  data: SimilarSalaryResponse | null;
}) {
  if (phase === "loading" || phase === "idle") {
    return (
      <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6">
        <div className="flex items-center gap-3 text-sm text-foreground/50 py-2">
          <div className="w-4 h-4 border-2 border-accent/40 border-t-accent rounded-full animate-spin" />
          유사 공고 연봉 분포를 계산하는 중…
        </div>
      </section>
    );
  }
  if (phase === "error" || !data) return null;

  const { stats, sampleSize, totalSimilar, thisJobValue, percentile, meta } = data;

  // 샘플이 너무 작거나 stats 없으면 "비교 불가" 표시
  if (!stats || sampleSize < 5) {
    return (
      <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h2 className="text-lg font-bold text-foreground/90">📊 유사 공고 연봉 비교</h2>
          <span className="px-2 py-0.5 text-[10px] rounded bg-foreground/10 text-foreground/50 font-bold uppercase tracking-wide">
            데이터 부족
          </span>
        </div>
        <p className="text-sm text-foreground/50">
          같은 직무·지역·고용형태·경력 대역까지 일치하는 유사 공고 샘플이{" "}
          {sampleSize}개로 부족해 분포를 만들 수 없습니다. 필터를 좁게 걸면
          신뢰도 낮은 비교를 피할 수 있지만, 샘플이 부족할 때 분포를 보여주지
          않는 것이 더 정직하다고 판단했습니다.
        </p>
      </section>
    );
  }

  // 전체 가로 축: min ~ max. 각 포인트의 위치(%)
  const span = Math.max(1, stats.max - stats.min);
  const pos = (v: number) => ((v - stats.min) / span) * 100;

  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-foreground/90">📊 유사 공고 연봉 비교</h2>
        <span className="px-2 py-0.5 text-[10px] rounded bg-success/15 text-success font-bold uppercase tracking-wide">
          실제 공고 집계
        </span>
      </div>

      <div className="text-xs text-foreground/50">
        <span className="text-foreground/80 font-medium">{meta.role}</span>
        {meta.region && <> · <span className="text-foreground/80 font-medium">{meta.region}</span></>}
        {" · "}
        <span className="text-foreground/80 font-medium">유효 샘플 {sampleSize}개</span>
        {totalSimilar > sampleSize && (
          <span className="text-foreground/30">
            {" "}(전체 {totalSimilar}개 중 이상치 제외)
          </span>
        )}
      </div>

      {/* 적용된 필터 축 */}
      <div className="flex flex-wrap gap-1.5">
        <FilterChip label={`직무: ${meta.role}`} active />
        {meta.region && <FilterChip label={`지역: ${meta.region}`} active />}
        {meta.filters.employmentType && (
          <FilterChip label={`고용형태: ${meta.filters.employmentType}`} active />
        )}
        {meta.filters.experienceBand && (
          <FilterChip label="경력 대역 일치" active />
        )}
        {meta.filters.tagOverlap && (
          <FilterChip label="업종 태그 교집합" active />
        )}
      </div>

      {/* 분포 가로 바 */}
      <div className="pt-6 pb-10 relative">
        <div className="relative h-3 rounded-full bg-card-border/50 overflow-visible">
          {/* p25 ~ p75 구간 박스 */}
          <div
            className="absolute top-0 bottom-0 bg-accent/25 rounded-sm"
            style={{
              left: `${pos(stats.p25)}%`,
              width: `${pos(stats.p75) - pos(stats.p25)}%`,
            }}
          />
          {/* median 마커 */}
          <div
            className="absolute top-[-4px] bottom-[-4px] w-0.5 bg-accent-light"
            style={{ left: `${pos(stats.median)}%` }}
          />
          {/* 이 공고 마커 (있을 때) */}
          {thisJobValue != null &&
            thisJobValue >= stats.min &&
            thisJobValue <= stats.max && (
              <div
                className="absolute top-[-8px] bottom-[-8px] w-1 bg-success rounded-sm"
                style={{ left: `${pos(thisJobValue)}%` }}
              />
            )}
        </div>

        {/* 스케일 라벨 */}
        <div className="absolute left-0 right-0 top-7 flex justify-between text-[10px] text-foreground/40">
          <span>{formatSalary(stats.min, false)}</span>
          <span>{formatSalary(stats.max, false)}</span>
        </div>

        {/* 이 공고 라벨 */}
        {thisJobValue != null && percentile != null && (
          <div
            className="absolute -bottom-0 text-[10px] font-bold text-success whitespace-nowrap"
            style={{
              left: `${Math.min(85, Math.max(5, pos(thisJobValue)))}%`,
              transform: "translateX(-50%)",
            }}
          >
            ● 이 공고 · 상위 {100 - percentile}%
          </div>
        )}
      </div>

      {/* 분포 수치 표 */}
      <div className="grid grid-cols-5 gap-1.5 pt-2">
        <DistCell label="최저" value={stats.min} />
        <DistCell label="하위 25%" value={stats.p25} />
        <DistCell label="중간값" value={stats.median} highlight />
        <DistCell label="상위 25%" value={stats.p75} />
        <DistCell label="최고" value={stats.max} />
      </div>

      {thisJobValue != null && (
        <div className="p-3 rounded-lg bg-card-border/30 text-[12px] text-foreground/70 leading-relaxed">
          이 공고의 대표 연봉{" "}
          <b className="text-foreground/90">{formatSalary(thisJobValue, true)}</b>
          {" "}은(는) 유사 공고 {sampleSize}개 분포에서
          {percentile != null && (
            <>
              {" "}
              <b className="text-foreground/90">상위 {100 - percentile}%</b>
              {" "}수준입니다.
            </>
          )}
          {stats.median > 0 && (
            <>
              {" "}중간값({formatSalary(stats.median, true)}) 대비{" "}
              <b
                className={
                  thisJobValue >= stats.median ? "text-success" : "text-warning"
                }
              >
                {thisJobValue >= stats.median ? "+" : ""}
                {Math.round(((thisJobValue - stats.median) / stats.median) * 100)}%
              </b>
              .
            </>
          )}
        </div>
      )}

      <p className="text-[10px] text-foreground/30 border-t border-card-border/50 pt-2 leading-relaxed">
        이 분포는 실시간 스크랩된 공고 중 <b>직무·지역·고용형태·경력 대역·업종
        태그</b>가 일치하는 {sampleSize}개의 연봉을 집계한 <b>실제 데이터</b>입니다.
        월급을 연봉 만원으로 오인한 값, 성과급 이상치(1,500만원 미만 또는 2억
        초과)는 자동 제외됐습니다. 인센티브·스톡옵션·복지는 미반영이므로
        시장 수준 비교용 참고값으로만 활용하세요.
      </p>
    </section>
  );
}

function FilterChip({ label, active }: { label: string; active: boolean }) {
  return (
    <span
      className={`px-2 py-0.5 text-[10px] rounded-full ${
        active
          ? "bg-accent/15 text-accent-light border border-accent/30"
          : "bg-card-border/20 text-foreground/40 border border-card-border/40"
      }`}
    >
      {label}
    </span>
  );
}

function DistCell({
  label,
  value,
  highlight,
}: {
  label: string;
  value: number;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-2 text-center space-y-0.5 ${
        highlight
          ? "bg-accent/10 border-accent/40"
          : "bg-card-border/20 border-card-border/40"
      }`}
    >
      <div className="text-[10px] text-foreground/40">{label}</div>
      <div
        className={`text-xs font-bold ${
          highlight ? "text-accent-light" : "text-foreground/80"
        }`}
      >
        {formatSalary(value, false)}
      </div>
    </div>
  );
}

// ── AI 요약 카드 (4섹션 마크다운 스트리밍) ─────────────
function SummaryCard({
  phase,
  text,
  error,
}: {
  phase: "idle" | "loading" | "done" | "error";
  text: string;
  error: string;
}) {
  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-foreground/90">🧠 AI 공고 분석</h2>
        <span className="px-2 py-0.5 text-[10px] rounded bg-accent/15 text-accent-light font-bold uppercase tracking-wide">
          AI 생성 콘텐츠
        </span>
      </div>

      {phase === "loading" && text.length === 0 && (
        <div className="flex items-center gap-3 text-sm text-foreground/50 py-4">
          <div className="w-4 h-4 border-2 border-accent/40 border-t-accent rounded-full animate-spin" />
          공고를 분석하는 중…
        </div>
      )}

      {phase === "error" && (
        <div className="p-3 rounded-lg bg-warning/10 text-warning text-sm">
          분석 실패: {error}
        </div>
      )}

      {text.length > 0 && <BlockSections text={text} />}

      <p className="text-[10px] text-foreground/30 border-t border-card-border/50 pt-2">
        이 분석은 Claude AI가 공고 본문을 기반으로 자동 생성한 내용입니다. 실제
        근무 조건·복지·업무 내용은 회사와 확인하세요.
      </p>
    </section>
  );
}

// ── 섹션 블록 렌더러 ───────────────────────────────
// ## 헤더로 섹션을 나누고, 각 섹션의 - 불릿 항목을 개별 라이트 블록으로 표시한다.
// 불릿이 없는 섹션(예: 단일 문단)은 하나의 블록으로 렌더한다.

interface ParsedSection {
  title: string;
  items: string[];   // - 불릿 (있을 경우)
  paragraph: string; // 불릿 외 문단 (있을 경우)
}

function parseSections(text: string): ParsedSection[] {
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;
  const lines = text.split("\n");

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (line.startsWith("## ")) {
      if (current) sections.push(current);
      current = { title: line.slice(3).trim(), items: [], paragraph: "" };
    } else if (line.startsWith("- ") && current) {
      current.items.push(line.slice(2).trim());
    } else if (line.trim() !== "" && current) {
      current.paragraph += (current.paragraph ? " " : "") + line.trim();
    }
  }
  if (current) sections.push(current);
  return sections;
}

// 섹션 제목 → 아이콘 + 강조색
function sectionStyle(title: string): { icon: string; accent: string } {
  if (title.includes("주요업무")) return { icon: "💼", accent: "text-accent-light" };
  if (title.includes("자격요건")) return { icon: "✓", accent: "text-success" };
  if (title.includes("복리후생")) return { icon: "🎁", accent: "text-warning" };
  if (title.includes("기업")) return { icon: "🏢", accent: "text-foreground/70" };
  return { icon: "•", accent: "text-foreground/70" };
}

function BlockSections({ text }: { text: string }) {
  const sections = parseSections(text);
  if (sections.length === 0) return null;

  return (
    <div className="space-y-6">
      {sections.map((section, si) => {
        const { icon, accent } = sectionStyle(section.title);
        const hasItems = section.items.length > 0;
        const hasParagraph = section.paragraph.length > 0;
        const emptyNote = !hasItems && !hasParagraph;

        return (
          <div key={si} className="space-y-2.5">
            <h3 className={`text-sm font-bold flex items-center gap-1.5 ${accent}`}>
              <span>{icon}</span>
              <span>{section.title}</span>
            </h3>

            {emptyNote && (
              <div className="rounded-lg bg-card-border/20 border border-card-border/40 p-3 text-[11px] text-foreground/40">
                내용 없음
              </div>
            )}

            {hasParagraph && (
              <div className="rounded-lg bg-card-border/20 border border-card-border/40 p-3 text-sm text-foreground/75 leading-relaxed">
                {section.paragraph}
              </div>
            )}

            {hasItems && (
              <div className="grid grid-cols-1 gap-2">
                {section.items.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-card-border/20 border border-card-border/40 px-3 py-2.5 text-sm text-foreground/80 leading-relaxed"
                  >
                    {item}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── 합격률 분석 카드 ────────────────────────────────
function MatchAnalysisCard({
  hasResume,
  phase,
  analysis,
  error,
  savedResume,
}: {
  hasResume: boolean;
  phase: "idle" | "loading" | "done" | "error";
  analysis: MatchAnalysis | null;
  error: string;
  savedResume: SavedResume | null;
}) {
  if (!hasResume) {
    return (
      <section className="rounded-2xl border border-dashed border-card-border bg-card-bg/40 p-5 sm:p-6 space-y-3 text-center">
        <div className="text-2xl">📄</div>
        <h2 className="text-base font-bold text-foreground/80">합격률 분석 이용하기</h2>
        <p className="text-sm text-foreground/50 max-w-md mx-auto">
          홈에서 이력서를 변환·저장하면 이 공고에 대한 합격 가능성을 AI가 분석해
          드립니다. 강점·부족한 점·보완 제안까지 한 번에 확인하세요.
        </p>
        <Link
          href="/?tab=resume"
          className="inline-block px-4 py-2 text-sm rounded-lg glow-btn text-white font-medium mt-2"
        >
          이력서 변환하러 가기
        </Link>
      </section>
    );
  }

  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-4 border-accent/30">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h2 className="text-lg font-bold text-foreground/90">🎯 내 이력서 기반 합격률</h2>
        <span className="px-2 py-0.5 text-[10px] rounded bg-accent/15 text-accent-light font-bold uppercase tracking-wide">
          AI 예측치
        </span>
      </div>

      {savedResume?.fileName && (
        <div className="text-[11px] text-foreground/40">
          저장된 이력서: {savedResume.fileName}
        </div>
      )}

      {phase === "loading" && !analysis && (
        <div className="flex items-center gap-3 text-sm text-foreground/50 py-4">
          <div className="w-4 h-4 border-2 border-accent/40 border-t-accent rounded-full animate-spin" />
          이력서를 공고와 비교하는 중…
        </div>
      )}

      {phase === "error" && (
        <div className="p-3 rounded-lg bg-warning/10 text-warning text-sm">
          분석 실패: {error}
        </div>
      )}

      {analysis && (
        <>
          <div className="flex items-center gap-6 py-2">
            <div className="relative w-24 h-24 shrink-0">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--card-border)"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  stroke="var(--success)"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={`${(analysis.score / 100) * 264} 264`}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-2xl font-bold text-foreground/90">
                  {analysis.score}
                </div>
                <div className="text-[10px] text-foreground/40">/ 100</div>
              </div>
            </div>
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 text-xs rounded-full bg-success/15 text-success font-bold">
                  적합도 {analysis.grade}
                </span>
              </div>
              {analysis.summary && (
                <p className="text-sm text-foreground/70">{analysis.summary}</p>
              )}
            </div>
          </div>

          {analysis.strengths.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-success uppercase tracking-wide">
                ✓ 강점
              </h3>
              <ul className="space-y-1 text-sm text-foreground/75">
                {analysis.strengths.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-success shrink-0">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysis.gaps.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-warning uppercase tracking-wide">
                △ 부족한 점
              </h3>
              <ul className="space-y-1 text-sm text-foreground/75">
                {analysis.gaps.map((g, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-warning shrink-0">•</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {analysis.suggestions.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold text-accent-light uppercase tracking-wide">
                → 보완 제안
              </h3>
              <ul className="space-y-1 text-sm text-foreground/75">
                {analysis.suggestions.map((s, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-accent-light shrink-0">•</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <p className="text-[10px] text-foreground/30 border-t border-card-border/50 pt-2 leading-relaxed">
        합격률 점수는 Claude AI가 이력서와 공고를 비교해 산출한 <b>예측치</b>
        입니다. 실제 서류 전형 결과는 회사 평가 기준·경쟁률·면접 결과에 따라
        크게 달라질 수 있으며, 이 수치는 참고 용도로만 활용하세요.
      </p>
    </section>
  );
}

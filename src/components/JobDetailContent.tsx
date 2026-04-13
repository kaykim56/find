"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import type { MatchResult, Job } from "@/lib/jobs";
import { getJobById, getStoredQuery } from "@/lib/job-session";
import { getResume, type SavedResume } from "@/lib/resume-storage";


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
interface ExperienceSalaryBand {
  label: string;
  minYears: number;
  maxYears: number;
  sampleSize: number;
  median: number;
  p25: number;
  p75: number;
}

interface SimilarSalaryResponse {
  stats: SalaryDistributionStats | null;
  sampleSize: number;     // 이상치 제거 후 유효 샘플
  totalSimilar: number;   // 필터링 전 전체 유사 공고
  thisJobValue: number | null;
  percentile: number | null;
  experienceBands: ExperienceSalaryBand[];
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

      {/* AI 요약 */}
      <SummaryCard phase={summaryPhase} text={summary} error={summaryError} />

      {/* 합격률 분석 섹션 (이력서 있을 때) 또는 CTA */}
      <MatchAnalysisCard
        hasResume={!!savedResume}
        phase={analysisPhase}
        analysis={analysis}
        error={analysisError}
        savedResume={savedResume}
      />

      {/* 유사 공고 대비 연봉 비교 */}
      <SimilarSalaryCard phase={similarPhase} data={similarData} />

      {/* 경력 구간별 연봉 밴드 */}
      <ExperienceSalaryChart phase={similarPhase} data={similarData} />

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

// ── 유사 공고 연봉 비교 카드 ─────────────────────────────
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
          유사 공고와 연봉 비교 중…
        </div>
      </section>
    );
  }
  if (phase === "error" || !data) return null;

  const { stats, sampleSize, thisJobValue } = data;

  if (!stats || sampleSize < 3) {
    return (
      <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-2">
        <h2 className="text-lg font-bold text-foreground/90">💰 연봉 비교</h2>
        <p className="text-sm text-foreground/50">
          비교 가능한 유사 공고가 부족합니다.
        </p>
      </section>
    );
  }

  // 연봉 협의 공고: thisJobValue가 없지만 유사 공고 데이터는 있는 경우
  if (thisJobValue == null) {
    return (
      <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-5">
        <h2 className="text-lg font-bold text-foreground/90">💰 이 포지션 시장 연봉</h2>
        <p className="text-sm text-foreground/50">
          이 공고는 연봉 협의이지만, 유사 공고 기준 시장 연봉을 확인할 수 있습니다.
        </p>

        {/* 핵심 수치: 예상 범위 */}
        <div className="text-center space-y-1">
          <div className="text-3xl sm:text-4xl font-black text-accent-light">
            {formatSalary(stats.p25, false)} ~ {formatSalary(stats.p75, false)}
          </div>
          <p className="text-xs text-foreground/40">
            중간값 {formatSalary(stats.median, false)}
          </p>
        </div>

        {/* 범위 바 */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between text-[11px] text-foreground/40">
              <span>하위 25%</span>
              <span>중간값</span>
              <span>상위 25%</span>
            </div>
            <div className="relative h-4 rounded-full bg-card-border/30 overflow-hidden">
              {/* p25~p75 범위 바 */}
              <div
                className="absolute h-full rounded-full bg-accent/40"
                style={{
                  left: `${(stats.p25 / stats.max) * 100}%`,
                  width: `${((stats.p75 - stats.p25) / stats.max) * 100}%`,
                }}
              />
              {/* median 마커 */}
              <div
                className="absolute top-0 h-full w-0.5 bg-accent-light"
                style={{ left: `${(stats.median / stats.max) * 100}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-foreground/30">
              <span>{formatSalary(stats.min, false)}</span>
              <span>{formatSalary(stats.max, false)}</span>
            </div>
          </div>
        </div>

        {/* 협상 팁 */}
        <div className="p-4 rounded-xl text-center text-sm font-medium bg-accent/10 border border-accent/30 text-accent-light">
          면접 시 {formatSalary(stats.median, false)} 이상을 기준으로 협상해보세요
        </div>

        <p className="text-[10px] text-foreground/30 text-center">
          같은 직무·지역·고용형태 공고 {sampleSize}개 기준
        </p>
      </section>
    );
  }

  const diff = thisJobValue - stats.median;
  const absDiff = Math.abs(diff);
  const isHigher = diff >= 0;
  const diffPercent = Math.round((absDiff / stats.median) * 100);

  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-5">
      {/* 핵심 한 줄: 더 받는지 덜 받는지 */}
      <div className="text-center space-y-3">
        <div
          className={`text-4xl sm:text-5xl font-black ${
            isHigher ? "text-success" : "text-red-400"
          }`}
        >
          {isHigher ? "+" : "-"}
          {formatSalary(absDiff, false)}
        </div>
        <p className="text-sm sm:text-base text-foreground/80 leading-relaxed">
          {isHigher ? (
            <>
              유사 공고보다{" "}
              <b className="text-success">{formatSalary(absDiff, false)}</b>{" "}
              더 줍니다
            </>
          ) : (
            <>
              다른 유사 공고에서는{" "}
              <b className="text-red-400">{formatSalary(absDiff, false)}</b>{" "}
              더 받고 있습니다
            </>
          )}
        </p>
      </div>

      {/* 심플 바: 이 공고 vs 시장 중간값 */}
      <div className="space-y-2">
        <SalaryBar
          label="이 공고"
          value={thisJobValue}
          maxValue={Math.max(thisJobValue, stats.median) * 1.1}
          color={isHigher ? "bg-success" : "bg-red-400"}
          bold
        />
        <SalaryBar
          label={`유사 ${sampleSize}개 중간값`}
          value={stats.median}
          maxValue={Math.max(thisJobValue, stats.median) * 1.1}
          color="bg-foreground/30"
        />
      </div>

      {/* 자극적 코멘트 */}
      <div
        className={`p-4 rounded-xl text-center text-sm font-medium ${
          isHigher
            ? "bg-success/10 border border-success/30 text-success"
            : "bg-red-400/10 border border-red-400/30 text-red-400"
        }`}
      >
        {isHigher
          ? diffPercent >= 20
            ? `시장 평균 대비 ${diffPercent}% 높은 연봉입니다. 놓치지 마세요.`
            : diffPercent >= 5
              ? `평균보다 ${diffPercent}% 높습니다. 괜찮은 조건이에요.`
              : "시장 평균과 비슷한 수준입니다."
          : diffPercent >= 20
            ? `시장 평균보다 ${diffPercent}% 낮습니다. 더 좋은 조건이 있을 수 있어요.`
            : diffPercent >= 5
              ? `평균보다 ${diffPercent}% 낮습니다. 다른 공고도 비교해보세요.`
              : "시장 평균과 비슷한 수준입니다."}
      </div>

      <p className="text-[10px] text-foreground/30 text-center">
        같은 직무·지역·고용형태 공고 {sampleSize}개 기준
      </p>
    </section>
  );
}

function SalaryBar({
  label,
  value,
  maxValue,
  color,
  bold,
}: {
  label: string;
  value: number;
  maxValue: number;
  color: string;
  bold?: boolean;
}) {
  const width = Math.max(15, (value / maxValue) * 100);
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs">
        <span
          className={bold ? "text-foreground/90 font-bold" : "text-foreground/50"}
        >
          {label}
        </span>
        <span
          className={bold ? "text-foreground/90 font-bold" : "text-foreground/50"}
        >
          {formatSalary(value, false)}
        </span>
      </div>
      <div className="h-3 rounded-full bg-card-border/30 overflow-hidden">
        <div
          className={`h-full rounded-full ${color} transition-all`}
          style={{ width: `${width}%` }}
        />
      </div>
    </div>
  );
}

// ── 경력 구간별 연봉 차트 ─────────────────────────────────
function ExperienceSalaryChart({
  phase,
  data,
}: {
  phase: "idle" | "loading" | "done" | "error";
  data: SimilarSalaryResponse | null;
}) {
  if (phase !== "done" || !data) return null;
  const bands = data.experienceBands;
  if (!bands || bands.length < 2) return null;

  // 전체 밴드에서 최대값 (바 스케일 기준)
  const globalMax = Math.max(...bands.map((b) => b.p75)) * 1.1;

  return (
    <section className="job-card rounded-2xl bg-card-bg p-5 sm:p-6 space-y-4">
      <h2 className="text-lg font-bold text-foreground/90">📊 경력별 예상 연봉</h2>
      <p className="text-xs text-foreground/40">
        같은 직무·지역의 공고 데이터 기준, 경력 구간별 연봉 범위
      </p>

      <div className="space-y-3">
        {bands.map((band) => {
          const leftPct = (band.p25 / globalMax) * 100;
          const widthPct = ((band.p75 - band.p25) / globalMax) * 100;
          const medianPct = (band.median / globalMax) * 100;

          return (
            <div key={band.label} className="space-y-1">
              {/* 라벨 + 수치 */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-foreground/70 w-14 shrink-0">
                  {band.label}
                </span>
                <span className="text-xs text-foreground/50">
                  {formatSalary(band.p25, false)} ~ {formatSalary(band.p75, false)}
                </span>
              </div>
              {/* 범위 바 */}
              <div className="relative h-3.5 rounded-full bg-card-border/20">
                {/* p25~p75 범위 */}
                <div
                  className="absolute h-full rounded-full bg-accent/35"
                  style={{ left: `${leftPct}%`, width: `${Math.max(widthPct, 2)}%` }}
                />
                {/* median 포인트 */}
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-accent-light ring-2 ring-card-bg"
                  style={{ left: `${medianPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* 범례 */}
      <div className="flex items-center justify-center gap-4 text-[10px] text-foreground/35 pt-1">
        <span className="flex items-center gap-1">
          <span className="inline-block w-6 h-2 rounded-full bg-accent/35" />
          25~75% 범위
        </span>
        <span className="flex items-center gap-1">
          <span className="inline-block w-2 h-2 rounded-full bg-accent-light" />
          중간값
        </span>
      </div>

      <p className="text-[10px] text-foreground/30 text-center">
        경력 구간별 공고 {bands.map((b) => `${b.label}(${b.sampleSize}건)`).join(", ")} 기준
      </p>
    </section>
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

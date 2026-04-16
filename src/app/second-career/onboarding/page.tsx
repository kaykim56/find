"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import { submitCandidate } from "@/lib/second-career";
import { hasTourDone, markTourDone, startStepTour } from "@/lib/onboarding-tour";
import "driver.js/dist/driver.css";

// ── Constants ───────────────────────────────────────────────
const JOB_CATEGORIES = [
  "경영/기획",
  "영업/마케팅",
  "IT/개발",
  "디자인",
  "재무/회계",
  "인사/총무",
  "생산/제조",
  "연구/R&D",
  "교육/강의",
  "기타 전문직",
];

const REGIONS = [
  "서울",
  "경기",
  "인천",
  "부산",
  "대구",
  "대전",
  "광주",
  "울산",
  "세종",
  "강원",
  "충청",
  "전라",
  "경상",
  "제주",
  "재택/원격",
];

const EMPLOYMENT_TYPES = [
  { key: "fulltime", label: "정규직" },
  { key: "contract", label: "계약직" },
  { key: "project", label: "프로젝트" },
  { key: "advisory", label: "자문" },
  { key: "parttime", label: "파트타임" },
];

const SALARY_BANDS = [
  "3,000만원 미만",
  "3,000 ~ 4,000만원",
  "4,000 ~ 5,000만원",
  "5,000 ~ 6,000만원",
  "6,000 ~ 7,000만원",
  "7,000 ~ 8,000만원",
  "8,000 ~ 1억원",
  "1억 ~ 1억 2천",
  "1억 2천 ~ 1억 5천",
  "1억 5천 이상",
];

const VISIBILITY_OPTIONS = [
  {
    key: "real",
    label: "실명 공개",
    desc: "이름·소속 이력이 모두 표시됩니다. 매칭 성사율이 가장 높습니다.",
  },
  {
    key: "initial",
    label: "이니셜만",
    desc: "이름은 'K 이사' 형태로, 전 직장명은 '대기업 A'처럼 표시됩니다.",
  },
  {
    key: "anonymous",
    label: "완전 익명",
    desc: "경력 요약만 공개. 기업의 컨택 요청을 수락해야 실명이 공개됩니다.",
  },
] as const;

type Visibility = (typeof VISIBILITY_OPTIONS)[number]["key"];

interface Profile {
  consented: boolean;
  yearsExp: string;
  jobCategory: string;
  region: string;
  employmentTypes: string[];
  prevSalaryBand: string;
  desiredSalaryBand: string;
  strengths: string[];
  resumeName: string;
  cvName: string;
  portfolioName: string;
  visibility: Visibility;
}

const INITIAL: Profile = {
  consented: false,
  yearsExp: "",
  jobCategory: "",
  region: "",
  employmentTypes: [],
  prevSalaryBand: "",
  desiredSalaryBand: "",
  strengths: [],
  resumeName: "",
  cvName: "",
  portfolioName: "",
  visibility: "initial",
};

const DRAFT_KEY = "secondCareer.draft.v1";
const STEPS = ["동의", "기본 정보", "희망 조건", "경력·문서", "공개 범위"] as const;

const DEMO_PROFILE: Profile = {
  consented: true,
  yearsExp: "22",
  jobCategory: "경영/기획",
  region: "서울",
  employmentTypes: ["advisory", "project"],
  prevSalaryBand: "1억 5천 이상",
  desiredSalaryBand: "8,000 ~ 1억원",
  strengths: ["사업 전략", "글로벌 PM", "조직 리빌딩"],
  resumeName: "김영수_이력서.pdf",
  cvName: "김영수_경력기술서.pdf",
  portfolioName: "",
  visibility: "initial",
};

// ── Page ───────────────────────────────────────────────────
export default function OnboardingPage() {
  return (
    <Suspense>
      <OnboardingInner />
    </Suspense>
  );
}

function OnboardingInner() {
  const searchParams = useSearchParams();
  const isDemo = searchParams.get("demo") === "true";

  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState<Profile>(isDemo ? DEMO_PROFILE : INITIAL);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // 실제 File 객체 보관 (Supabase Storage 업로드용)
  const filesRef = useRef<{ resume?: File; cv?: File; portfolio?: File }>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setProfile({ ...INITIAL, ...JSON.parse(raw) });
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(profile));
    } catch {}
  }, [profile]);

  // 가이드 투어: 첫 방문 시 각 스텝 진입할 때 자동 시작
  useEffect(() => {
    if (!hasTourDone()) {
      startStepTour(step);
      if (step === 4) markTourDone(); // 마지막 스텝까지 오면 완료 처리
    }
  }, [step]);

  const update = <K extends keyof Profile>(k: K, v: Profile[K]) =>
    setProfile((p) => ({ ...p, [k]: v }));

  const canNext = useMemo(() => validateStep(step, profile), [step, profile]);

  const handleNext = () => {
    if (!canNext || submitting) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else handleSubmit();
  };

  const handleSubmit = async () => {
    if (isDemo) {
      setSubmitted(true);
      return;
    }
    setSubmitting(true);
    setSubmitError("");

    const result = await submitCandidate(profile, filesRef.current);

    if (result.ok) {
      try { localStorage.removeItem(DRAFT_KEY); } catch {}
      setSubmitted(true);
    } else {
      setSubmitError(result.error || "제출 중 오류가 발생했습니다. 다시 시도해주세요.");
    }
    setSubmitting(false);
  };

  if (submitted) return <SubmittedScreen />;

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {isDemo && (
        <div className="bg-accent/10 border-b border-accent/20 text-center py-2.5 px-4">
          <p className="text-xs text-foreground/80">
            <b>체험 모드</b> — 샘플 데이터로 미리 채워져 있습니다. 각 단계를 자유롭게 둘러보세요.
            <Link href="/second-career/onboarding" className="ml-2 underline text-foreground hover:text-foreground/70">
              실제 등록하기
            </Link>
          </p>
        </div>
      )}

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-8 sm:py-12">
        {/* Progress */}
        <ProgressBar step={step} total={STEPS.length} />

        <div className="mt-8 anim-fade-up" key={step}>
          {step === 0 && <ConsentStep profile={profile} update={update} />}
          {step === 1 && <BasicStep profile={profile} update={update} />}
          {step === 2 && <SalaryStep profile={profile} update={update} />}
          {step === 3 && <CareerStep profile={profile} update={update} filesRef={filesRef} />}
          {step === 4 && <VisibilityStep profile={profile} update={update} />}
        </div>

        {/* Nav */}
        <div className="mt-10 flex items-center justify-between gap-3">
          {step > 0 ? (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              className="px-5 py-2.5 rounded-lg text-sm text-foreground/60 hover:text-foreground/90 transition-colors"
            >
              ← 이전
            </button>
          ) : (
            <Link
              href="/second-career"
              className="px-5 py-2.5 rounded-lg text-sm text-foreground/60 hover:text-foreground/90 transition-colors"
            >
              ← 돌아가기
            </Link>
          )}
          <button
            data-tour="next-btn"
            type="button"
            onClick={handleNext}
            disabled={!canNext || submitting}
            className="glow-btn px-6 py-2.5 rounded-lg text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed"
          >
            {submitting
              ? "등록 중..."
              : step === STEPS.length - 1
                ? "등록 완료"
                : "다음 →"}
          </button>
        </div>

        {submitError && (
          <p className="mt-3 text-xs text-red-400 text-center">{submitError}</p>
        )}
      </main>
    </div>
  );
}

// ── Validation ─────────────────────────────────────────────
function validateStep(step: number, p: Profile): boolean {
  switch (step) {
    case 0:
      return p.consented;
    case 1:
      return !!(
        p.yearsExp &&
        +p.yearsExp >= 0 &&
        p.jobCategory &&
        p.region &&
        p.employmentTypes.length > 0
      );
    case 2:
      return !!(p.prevSalaryBand && p.desiredSalaryBand);
    case 3:
      return p.strengths.length >= 3 && !!p.resumeName;
    case 4:
      return !!p.visibility;
    default:
      return false;
  }
}

// ── Steps ───────────────────────────────────────────────────
function ConsentStep({
  profile,
  update,
}: {
  profile: Profile;
  update: <K extends keyof Profile>(k: K, v: Profile[K]) => void;
}) {
  return (
    <div>
      <StepTitle
        title="먼저 확인해주세요"
        subtitle="세컨드 커리어는 본인의 자발적 의사에 기반한 매칭 서비스입니다."
      />
      <div data-tour="consent-box" className="rounded-xl border border-card-border bg-card-bg p-6 space-y-4 text-sm leading-relaxed text-foreground/75">
        <p>
          본 서비스는 <b className="text-foreground">경력에 맞는 합리적
          조건</b>으로 다시 일하고자 하는 분들을 위한 기능입니다. 연령이나 경력
          연차로 필터링되지 않으며, 본인이 원하는 조건을 직접 제시합니다.
        </p>
        <p>
          <b className="text-foreground">직전 연봉 정보는 기업에 절대
          공개되지 않습니다.</b> 기업에는 본인이 선택한 희망 연봉 밴드만
          노출됩니다.
        </p>
        <p className="text-foreground/55 text-xs">
          등록된 정보는 매칭 목적으로만 사용되며, 언제든지 프로필을 비활성화할
          수 있습니다.
        </p>
      </div>

      <label data-tour="consent-check" className="mt-6 flex items-start gap-3 cursor-pointer group">
        <input
          type="checkbox"
          checked={profile.consented}
          onChange={(e) => update("consented", e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-foreground"
        />
        <span className="text-sm text-foreground/80 group-hover:text-foreground">
          위 내용을 확인했으며, 본인의 자발적 의사로 서비스를 이용합니다.
        </span>
      </label>
    </div>
  );
}

function BasicStep({
  profile,
  update,
}: {
  profile: Profile;
  update: <K extends keyof Profile>(k: K, v: Profile[K]) => void;
}) {
  const toggleEmployment = (key: string) => {
    const next = profile.employmentTypes.includes(key)
      ? profile.employmentTypes.filter((k) => k !== key)
      : [...profile.employmentTypes, key];
    update("employmentTypes", next);
  };

  return (
    <div>
      <StepTitle
        title="기본 정보"
        subtitle="검색·매칭에 사용되는 기본 정보입니다."
      />
      <div className="space-y-6">
        <Field label="경력 연차">
          <div data-tour="years-exp" className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              max={60}
              value={profile.yearsExp}
              onChange={(e) => update("yearsExp", e.target.value)}
              placeholder="예: 18"
              className="w-28 bg-card-bg border border-card-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-foreground/40 transition-colors"
            />
            <span className="text-sm text-foreground/50">년</span>
          </div>
        </Field>

        <div data-tour="job-category">
          <Field label="직무 카테고리">
            <Chips
              items={JOB_CATEGORIES}
              value={profile.jobCategory}
              onChange={(v) => update("jobCategory", v)}
            />
          </Field>
        </div>

        <div data-tour="region">
          <Field label="희망 근무 지역">
            <Chips
              items={REGIONS}
              value={profile.region}
              onChange={(v) => update("region", v)}
            />
          </Field>
        </div>

        <div data-tour="emp-types">
        <Field label="희망 근무 형태" hint="복수 선택 가능">
          <div className="flex flex-wrap gap-2">
            {EMPLOYMENT_TYPES.map((t) => {
              const active = profile.employmentTypes.includes(t.key);
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => toggleEmployment(t.key)}
                  className={`px-4 py-2 rounded-lg text-sm border transition-colors ${
                    active
                      ? "border-foreground bg-foreground text-background"
                      : "border-card-border text-foreground/70 hover:border-foreground/40"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </Field>
        </div>
      </div>
    </div>
  );
}

function SalaryStep({
  profile,
  update,
}: {
  profile: Profile;
  update: <K extends keyof Profile>(k: K, v: Profile[K]) => void;
}) {
  return (
    <div>
      <StepTitle
        title="희망 조건"
        subtitle="본인이 수용 가능한 조건을 직접 선택합니다."
      />

      <div data-tour="salary-notice" className="rounded-lg border border-card-border/70 bg-card-bg/40 px-4 py-3 text-xs text-foreground/55 mb-6 flex items-start gap-2">
        <span className="text-success shrink-0">🔒</span>
        <span>
          직전 연봉은 <b className="text-foreground/80">기업에 절대
          공개되지 않습니다.</b> 내부 매칭 스코어링에만 사용됩니다.
        </span>
      </div>

      <div className="space-y-6">
        <div data-tour="prev-salary">
          <Field label="직전 연봉 밴드" hint="비공개 · 매칭 계산용">
            <Select
              value={profile.prevSalaryBand}
              onChange={(v) => update("prevSalaryBand", v)}
              options={SALARY_BANDS}
              placeholder="선택해주세요"
            />
          </Field>
        </div>

        <div data-tour="desired-salary">
          <Field label="희망 연봉 밴드" hint="기업에 노출됩니다">
            <Select
              value={profile.desiredSalaryBand}
              onChange={(v) => update("desiredSalaryBand", v)}
              options={SALARY_BANDS}
              placeholder="선택해주세요"
            />
          </Field>
        </div>

        {profile.prevSalaryBand && profile.desiredSalaryBand && (
          <SalaryCompareHint
            prev={profile.prevSalaryBand}
            desired={profile.desiredSalaryBand}
          />
        )}
      </div>
    </div>
  );
}

function SalaryCompareHint({ prev, desired }: { prev: string; desired: string }) {
  const prevIdx = SALARY_BANDS.indexOf(prev);
  const desIdx = SALARY_BANDS.indexOf(desired);
  if (prevIdx < 0 || desIdx < 0) return null;

  if (desIdx < prevIdx) {
    return (
      <div className="rounded-lg border border-success/30 bg-success/5 px-4 py-3 text-xs text-foreground/75">
        <b className="text-success">유연 조건 설정 완료.</b> 경력 대비 합리적
        단가를 찾는 기업의 제안 가능성이 높아집니다.
      </div>
    );
  }
  if (desIdx === prevIdx) {
    return (
      <div className="rounded-lg border border-card-border bg-card-bg/40 px-4 py-3 text-xs text-foreground/60">
        직전 연봉과 동일한 밴드를 희망하셨습니다. 이 서비스는 유연한 조건에
        최적화되어 있어요.
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-warning/30 bg-warning/5 px-4 py-3 text-xs text-foreground/75">
      <b className="text-warning">참고</b> 희망 연봉이 직전 연봉보다 높습니다.
      이 서비스의 강점이 덜 발휘될 수 있습니다.
    </div>
  );
}

function CareerStep({
  profile,
  update,
  filesRef,
}: {
  profile: Profile;
  update: <K extends keyof Profile>(k: K, v: Profile[K]) => void;
  filesRef: React.RefObject<{ resume?: File; cv?: File; portfolio?: File }>;
}) {
  const [parsing, setParsing] = useState(false);
  const [parseResult, setParseResult] = useState<string | null>(null);

  const handleResumePick = async (name: string, file?: File) => {
    update("resumeName", name);
    if (filesRef.current) filesRef.current.resume = file;

    // 파일이 있으면 자동 프로필 추출
    if (!file) { setParseResult(null); return; }

    setParsing(true);
    setParseResult(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/second-career/parse", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (data.ok && data.profile) {
        const p = data.profile as {
          name?: string | null;
          yearsExp?: number | null;
          jobCategory?: string | null;
          strengths?: string[];
          prevCompany?: string | null;
          region?: string | null;
        };
        // 빈 필드만 채우기 (이미 입력한 값은 건드리지 않음)
        const filled: string[] = [];
        if (p.name && !profile.yearsExp) {
          // name은 별도 필드가 아니라 향후 사용; 지금은 알림만
        }
        if (p.yearsExp && !profile.yearsExp) {
          update("yearsExp", String(p.yearsExp));
          filled.push(`경력 ${p.yearsExp}년`);
        }
        if (p.jobCategory && !profile.jobCategory) {
          update("jobCategory", p.jobCategory);
          filled.push(p.jobCategory);
        }
        if (p.region && !profile.region) {
          update("region", p.region);
          filled.push(p.region);
        }
        if (p.strengths?.length && profile.strengths.length === 0) {
          update("strengths", p.strengths.slice(0, 5));
          filled.push(`강점 ${p.strengths.length}개`);
        }
        setParseResult(
          filled.length > 0
            ? `자동 추출: ${filled.join(", ")}`
            : "이력서를 분석했지만 새로 채울 항목이 없어요."
        );
      } else {
        setParseResult(null);
      }
    } catch {
      setParseResult(null);
    } finally {
      setParsing(false);
    }
  };

  return (
    <div>
      <StepTitle
        title="경력과 강점"
        subtitle="이력서를 올리면 경력·강점이 자동으로 채워집니다."
      />

      <div className="space-y-6">
        {/* 이력서가 없는 경우 작성 도우미 안내 */}
        {!profile.resumeName && (
          <div data-tour="resume-helper" className="rounded-xl border border-dashed border-card-border bg-card-bg/30 p-5 text-center anim-fade-up">
            <p className="text-sm text-foreground/70 mb-1">
              이력서가 없으신가요?
            </p>
            <p className="text-xs text-foreground/45 mb-4">
              대화하듯 말씀하시면 이력서를 만들어 드립니다.
            </p>
            <Link
              href="/second-career/resume-builder"
              className="inline-block glow-btn px-5 py-2 rounded-lg text-sm font-medium"
            >
              대화로 이력서 만들기
            </Link>
          </div>
        )}

        <div data-tour="resume-upload">
        <Field label="이력서" hint="필수 · PDF, DOCX — 업로드 시 자동 분석">
          <FilePicker
            name={profile.resumeName}
            onPick={handleResumePick}
            accept=".pdf,.docx,.hwp"
          />
          {parsing && (
            <div className="flex items-center gap-2 mt-2 text-xs text-foreground/60">
              <div className="w-3 h-3 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
              이력서를 분석하고 있어요...
            </div>
          )}
          {parseResult && !parsing && (
            <div className="mt-2 px-3 py-2 rounded-lg bg-success/10 border border-success/20 text-xs text-success">
              ✓ {parseResult}
            </div>
          )}
        </Field>
        </div>

        <div data-tour="strengths">
        <Field label="강점 태그" hint="3~5개 · 이력서에서 자동 추출됨">
          <TagInput
            tags={profile.strengths}
            onChange={(t) => update("strengths", t)}
            max={5}
          />
        </Field>
        </div>

        <Field label="경력기술서" hint="선택">
          <FilePicker
            name={profile.cvName}
            onPick={(n, f) => { update("cvName", n); if (filesRef.current) filesRef.current.cv = f; }}
            accept=".pdf,.docx,.hwp"
          />
        </Field>

        <Field label="포트폴리오" hint="선택">
          <FilePicker
            name={profile.portfolioName}
            onPick={(n, f) => { update("portfolioName", n); if (filesRef.current) filesRef.current.portfolio = f; }}
            accept=".pdf,.docx,.hwp,.zip"
          />
        </Field>
      </div>
    </div>
  );
}

function VisibilityStep({
  profile,
  update,
}: {
  profile: Profile;
  update: <K extends keyof Profile>(k: K, v: Profile[K]) => void;
}) {
  return (
    <div>
      <StepTitle
        title="공개 범위"
        subtitle="기업에게 어떻게 보일지 선택합니다. 언제든 변경할 수 있어요."
      />

      <div data-tour="visibility" className="space-y-2.5">
        {VISIBILITY_OPTIONS.map((opt) => {
          const active = profile.visibility === opt.key;
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => update("visibility", opt.key)}
              className={`w-full text-left rounded-xl border p-5 transition-all ${
                active
                  ? "border-foreground bg-card-bg"
                  : "border-card-border bg-card-bg/40 hover:border-foreground/40"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium">{opt.label}</span>
                {active && <span className="text-xs text-success">✓ 선택됨</span>}
              </div>
              <p className="text-xs text-foreground/55 leading-relaxed">
                {opt.desc}
              </p>
            </button>
          );
        })}
      </div>

      <ReviewSummary profile={profile} />
    </div>
  );
}

function ReviewSummary({ profile }: { profile: Profile }) {
  const emp = profile.employmentTypes
    .map((k) => EMPLOYMENT_TYPES.find((e) => e.key === k)?.label)
    .filter(Boolean)
    .join(", ");

  return (
    <div data-tour="review" className="mt-10 rounded-xl border border-card-border bg-card-bg/60 p-5">
      <p className="text-xs tracking-widest text-foreground/40 mb-3">
        제출 전 확인
      </p>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
        <Row k="경력" v={`${profile.yearsExp}년`} />
        <Row k="직무" v={profile.jobCategory} />
        <Row k="지역" v={profile.region} />
        <Row k="근무형태" v={emp} />
        <Row k="희망 연봉" v={profile.desiredSalaryBand} />
        <Row k="강점" v={profile.strengths.join(" · ")} />
        <Row k="이력서" v={profile.resumeName || "—"} />
      </dl>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="text-foreground/40">{k}</dt>
      <dd className="text-foreground/85">{v || "—"}</dd>
    </>
  );
}

// ── Shared UI ──────────────────────────────────────────────
function ProgressBar({ step, total }: { step: number; total: number }) {
  const pct = ((step + 1) / total) * 100;
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] text-foreground/40 mb-2">
        <span>
          {step + 1} / {total} · {STEPS[step]}
        </span>
        <Link
          href="/second-career"
          className="hover:text-foreground/70 transition-colors"
        >
          나가기
        </Link>
      </div>
      <div className="h-1 rounded-full bg-card-border/40 overflow-hidden">
        <div
          className="h-full bg-foreground transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function StepTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-8">
      <h2 className="text-2xl font-semibold mb-2">{title}</h2>
      <p className="text-sm text-foreground/55">{subtitle}</p>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2.5">
        <label className="text-sm font-medium text-foreground/85">{label}</label>
        {hint && <span className="text-[11px] text-foreground/40">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Chips({
  items,
  value,
  onChange,
}: {
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => {
        const active = value === item;
        return (
          <button
            key={item}
            type="button"
            onClick={() => onChange(item)}
            className={`px-3.5 py-2 rounded-lg text-sm border transition-colors ${
              active
                ? "border-foreground bg-foreground text-background"
                : "border-card-border text-foreground/70 hover:border-foreground/40"
            }`}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

function Select({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: readonly string[];
  placeholder: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full bg-card-bg border border-card-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-foreground/40 transition-colors"
    >
      <option value="">{placeholder}</option>
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function TagInput({
  tags,
  onChange,
  max,
}: {
  tags: string[];
  onChange: (t: string[]) => void;
  max: number;
}) {
  const [draft, setDraft] = useState("");

  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, "");
    if (!t || tags.includes(t) || tags.length >= max) return;
    onChange([...tags, t]);
    setDraft("");
  };

  return (
    <div className="rounded-lg border border-card-border bg-card-bg px-3 py-2 focus-within:border-foreground/40 transition-colors">
      <div className="flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span
            key={t}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-foreground/10 text-xs text-foreground/90"
          >
            {t}
            <button
              type="button"
              onClick={() => onChange(tags.filter((x) => x !== t))}
              className="text-foreground/40 hover:text-foreground"
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            if (v.endsWith(",")) add(v);
            else setDraft(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(draft);
            } else if (e.key === "Backspace" && !draft && tags.length) {
              onChange(tags.slice(0, -1));
            }
          }}
          placeholder={
            tags.length === 0
              ? "예: 프로젝트 리드, 글로벌 세일즈, 팀빌딩"
              : tags.length >= max
                ? "최대 개수에 도달했어요"
                : "추가..."
          }
          disabled={tags.length >= max}
          className="flex-1 min-w-[160px] bg-transparent text-sm outline-none py-1"
        />
      </div>
    </div>
  );
}

function FilePicker({
  name,
  onPick,
  accept,
}: {
  name: string;
  onPick: (n: string, f?: File) => void;
  accept: string;
}) {
  return (
    <label className="flex items-center gap-3 rounded-lg border border-dashed border-card-border bg-card-bg/40 px-4 py-3 cursor-pointer hover:border-foreground/40 transition-colors">
      <input
        type="file"
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f.name, f);
        }}
        className="hidden"
      />
      <span className="text-foreground/40 text-lg">＋</span>
      <span className="text-sm text-foreground/70 truncate">
        {name || "파일 선택"}
      </span>
      {name && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            onPick("");
          }}
          className="ml-auto text-foreground/40 hover:text-foreground text-sm"
        >
          ×
        </button>
      )}
    </label>
  );
}

// ── Submitted ──────────────────────────────────────────────
function SubmittedScreen() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-md w-full text-center anim-fade-up">
          <div className="w-14 h-14 mx-auto rounded-full bg-success/15 text-success flex items-center justify-center text-2xl mb-6">
            ✓
          </div>
          <h1 className="text-2xl font-semibold mb-3">프로필이 등록되었습니다</h1>
          <p className="text-sm text-foreground/55 leading-relaxed mb-8">
            간단한 검수 후 기업에 노출됩니다. 매칭 제안이 오면 등록된 이메일로
            알려드릴게요.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center">
            <Link
              href="/second-career"
              className="glow-btn px-5 py-2.5 rounded-lg text-sm font-medium"
            >
              돌아가기
            </Link>
            <Link
              href="/"
              className="px-5 py-2.5 rounded-lg text-sm font-medium border border-card-border text-foreground/80 hover:border-foreground/30 transition-colors"
            >
              공고 둘러보기
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

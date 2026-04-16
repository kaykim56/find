"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import {
  loadCandidates,
  loadContactRequests,
  saveContactRequest,
  toEmployerView,
  fetchCandidatesForEmployer,
  fetchContactRequests,
  submitContactRequest,
  employmentLabel,
  formatTimeAgo,
  type CandidateProfile,
  type EmployerCandidateView,
  type ContactRequest,
} from "@/lib/second-career";

const JOB_CATEGORIES = [
  "전체",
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
  "전체",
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

const EMP_FILTERS = [
  { key: "fulltime", label: "정규직" },
  { key: "contract", label: "계약직" },
  { key: "project", label: "프로젝트" },
  { key: "advisory", label: "자문" },
  { key: "parttime", label: "파트타임" },
];

const SALARY_BANDS = [
  "전체",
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

const EXP_RANGES = [
  { key: "all", label: "전체" },
  { key: "0-5", label: "0~5년" },
  { key: "5-10", label: "5~10년" },
  { key: "10-15", label: "10~15년" },
  { key: "15+", label: "15년 이상" },
];

// ── Demo seed ──────────────────────────────────────────────
const DEMO_SEED: CandidateProfile[] = [
  {
    id: "demo-1",
    consented: true,
    name: "김재훈",
    prevCompany: "삼성전자",
    yearsExp: "22",
    jobCategory: "경영/기획",
    region: "서울",
    employmentTypes: ["advisory", "project"],
    prevSalaryBand: "1억 5천 이상",
    desiredSalaryBand: "8,000 ~ 1억원",
    strengths: ["사업 전략", "글로벌 PM", "조직 리빌딩"],
    resumeName: "김재훈_경력기술서.pdf",
    cvName: "",
    portfolioName: "",
    visibility: "initial",
    submittedAt: Date.now() - 3 * 86400000,
  },
  {
    id: "demo-2",
    consented: true,
    yearsExp: "16",
    jobCategory: "영업/마케팅",
    region: "경기",
    employmentTypes: ["contract", "fulltime"],
    prevSalaryBand: "1억 ~ 1억 2천",
    desiredSalaryBand: "6,000 ~ 7,000만원",
    strengths: ["B2B 영업", "채널 파트너십", "해외 거래"],
    resumeName: "resume.pdf",
    cvName: "career.pdf",
    portfolioName: "",
    visibility: "anonymous",
    submittedAt: Date.now() - 86400000,
  },
  {
    id: "demo-3",
    consented: true,
    name: "박성우",
    prevCompany: "네이버",
    yearsExp: "18",
    jobCategory: "IT/개발",
    region: "재택/원격",
    employmentTypes: ["project", "advisory"],
    prevSalaryBand: "1억 5천 이상",
    desiredSalaryBand: "1억 ~ 1억 2천",
    strengths: ["백엔드 아키텍처", "대용량 트래픽", "MLOps"],
    resumeName: "resume.pdf",
    cvName: "",
    portfolioName: "portfolio.pdf",
    visibility: "real",
    submittedAt: Date.now() - 6 * 3600000,
  },
];

// ── Page ────────────────────────────────────────────────────
export default function EmployerDashboard() {
  const [candidates, setCandidates] = useState<EmployerCandidateView[]>([]);
  const [contacts, setContacts] = useState<ContactRequest[]>([]);
  const [jobCat, setJobCat] = useState("전체");
  const [region, setRegion] = useState("전체");
  const [salary, setSalary] = useState("전체");
  const [expRange, setExpRange] = useState("all");
  const [empTypes, setEmpTypes] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<EmployerCandidateView | null>(null);
  const [creditsLeft, setCreditsLeft] = useState(10);

  const refresh = async () => {
    const [c, r] = await Promise.all([
      fetchCandidatesForEmployer(),
      fetchContactRequests(),
    ]);
    setCandidates(c);
    setContacts(r);
  };

  useEffect(() => {
    refresh();
  }, []);

  const filtered = useMemo(() => {
    return candidates.filter((c) => {
      if (jobCat !== "전체" && c.jobCategory !== jobCat) return false;
      if (region !== "전체" && c.region !== region) return false;
      if (salary !== "전체" && c.desiredSalaryBand !== salary) return false;
      if (empTypes.length && !empTypes.some((e) => c.employmentTypes.includes(e)))
        return false;
      if (expRange !== "all") {
        const y = c.yearsExp;
        if (expRange === "0-5" && !(y < 5)) return false;
        if (expRange === "5-10" && !(y >= 5 && y < 10)) return false;
        if (expRange === "10-15" && !(y >= 10 && y < 15)) return false;
        if (expRange === "15+" && !(y >= 15)) return false;
      }
      if (query) {
        const q = query.toLowerCase();
        const hay = [
          c.displayName,
          c.jobCategory,
          c.region,
          ...c.strengths,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [candidates, jobCat, region, salary, empTypes, expRange, query]);

  const toggleEmp = (k: string) =>
    setEmpTypes((prev) =>
      prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
    );

  const resetFilters = () => {
    setJobCat("전체");
    setRegion("전체");
    setSalary("전체");
    setExpRange("all");
    setEmpTypes([]);
    setQuery("");
  };

  const openDetail = (c: EmployerCandidateView) => {
    // 크레딧 차감 (이미 본 프로필은 차감 안 함 — 간단한 시뮬)
    const alreadyViewed = contacts.some(
      (r) => r.candidateId === c.id && r.status !== "declined"
    );
    if (!alreadyViewed && creditsLeft > 0) {
      setCreditsLeft((v) => v - 1);
    }
    setSelected(c);
  };

  const seedDemo = () => {
    try {
      const list = JSON.parse(
        localStorage.getItem("secondCareer.submissions") ?? "[]"
      );
      const ids = new Set(list.map((c: CandidateProfile) => c.id));
      for (const d of DEMO_SEED) if (!ids.has(d.id)) list.push(d);
      localStorage.setItem("secondCareer.submissions", JSON.stringify(list));
    } catch {}
    refresh();
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Top bar */}
      <div className="border-b border-card-border/60 bg-card-bg/40">
        <div className="max-w-6xl mx-auto px-4 py-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] tracking-widest text-foreground/40">
              SECOND CAREER · EMPLOYER
            </p>
            <h1 className="text-xl font-semibold mt-1">인재 검색</h1>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="px-3 py-1.5 rounded-full border border-card-border text-foreground/70">
              열람 크레딧{" "}
              <b className="text-foreground">{creditsLeft}</b> / 10
            </span>
            <Link
              href="/second-career"
              className="text-foreground/50 hover:text-foreground/90 transition-colors"
            >
              소개로
            </Link>
          </div>
        </div>
      </div>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6 grid lg:grid-cols-[260px_1fr] gap-6">
        {/* Filters */}
        <aside className="space-y-6 lg:sticky lg:top-[5.5rem] lg:self-start lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <FilterGroup title="검색">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="강점·직무 키워드..."
              className="w-full bg-card-bg border border-card-border rounded-lg px-3 py-2 text-sm outline-none focus:border-foreground/40"
            />
          </FilterGroup>

          <FilterGroup title="직무">
            <PillRow items={JOB_CATEGORIES} value={jobCat} onChange={setJobCat} />
          </FilterGroup>

          <FilterGroup title="지역">
            <PillRow items={REGIONS} value={region} onChange={setRegion} />
          </FilterGroup>

          <FilterGroup title="경력 연차">
            <PillRow
              items={EXP_RANGES.map((r) => r.label)}
              value={EXP_RANGES.find((r) => r.key === expRange)?.label ?? "전체"}
              onChange={(l) => {
                const r = EXP_RANGES.find((x) => x.label === l);
                if (r) setExpRange(r.key);
              }}
            />
          </FilterGroup>

          <FilterGroup title="희망 연봉">
            <select
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              className="w-full bg-card-bg border border-card-border rounded-lg px-3 py-2 text-sm outline-none focus:border-foreground/40"
            >
              {SALARY_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </FilterGroup>

          <FilterGroup title="근무 형태">
            <div className="flex flex-wrap gap-1.5">
              {EMP_FILTERS.map((e) => {
                const active = empTypes.includes(e.key);
                return (
                  <button
                    key={e.key}
                    type="button"
                    onClick={() => toggleEmp(e.key)}
                    className={`px-2.5 py-1.5 rounded-md text-xs border transition-colors ${
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-card-border text-foreground/70 hover:border-foreground/40"
                    }`}
                  >
                    {e.label}
                  </button>
                );
              })}
            </div>
          </FilterGroup>

          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-foreground/50 hover:text-foreground/90"
          >
            필터 초기화
          </button>

          <div className="rounded-lg border border-card-border/60 bg-card-bg/30 p-3 text-[11px] text-foreground/50 leading-relaxed">
            * 본 서비스는 연령을 검색 조건으로 제공하지 않습니다.
          </div>
        </aside>

        {/* Results */}
        <section>
          <div className="flex items-baseline justify-between mb-4">
            <p className="text-sm text-foreground/60">
              총 <b className="text-foreground">{filtered.length}</b>명
            </p>
            {candidates.length === 0 && (
              <button
                type="button"
                onClick={seedDemo}
                className="text-xs px-3 py-1.5 rounded-md border border-card-border text-foreground/60 hover:border-foreground/40"
              >
                데모 데이터 불러오기
              </button>
            )}
          </div>

          {filtered.length === 0 ? (
            <EmptyState candidates={candidates} onSeed={seedDemo} />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3 anim-stagger">
              {filtered.map((c) => (
                <CandidateCard
                  key={c.id}
                  c={c}
                  onOpen={() => openDetail(c)}
                  contactCount={
                    contacts.filter((r) => r.candidateId === c.id).length
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>

      {selected && (
        <DetailModal
          c={selected}
          onClose={() => setSelected(null)}
          onSubmitContact={async (req) => {
            await submitContactRequest(req);
            await refresh();
            setSelected(null);
          }}
        />
      )}
    </div>
  );
}

// ── Components ─────────────────────────────────────────────
function FilterGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[11px] tracking-widest text-foreground/40 mb-2">
        {title.toUpperCase()}
      </p>
      {children}
    </div>
  );
}

function PillRow({
  items,
  value,
  onChange,
}: {
  items: readonly string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it) => {
        const active = value === it;
        return (
          <button
            key={it}
            type="button"
            onClick={() => onChange(it)}
            className={`px-2.5 py-1 rounded-md text-xs border transition-colors ${
              active
                ? "border-foreground bg-foreground text-background"
                : "border-card-border text-foreground/65 hover:border-foreground/40"
            }`}
          >
            {it}
          </button>
        );
      })}
    </div>
  );
}

function CandidateCard({
  c,
  onOpen,
  contactCount,
}: {
  c: EmployerCandidateView;
  onOpen: () => void;
  contactCount: number;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="text-left rounded-xl border border-card-border bg-card-bg p-5 hover:border-foreground/30 transition-all job-card"
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground/95 truncate">
            {c.displayName}
          </p>
          <p className="text-xs text-foreground/45 mt-0.5">
            {c.yearsExp}년차 · {c.region}
            {c.displayCompany ? ` · ${c.displayCompany}` : ""}
          </p>
        </div>
        <VisibilityBadge v={c.visibility} />
      </div>

      <div className="flex flex-wrap gap-1 mb-3">
        {c.strengths.slice(0, 3).map((s) => (
          <span
            key={s}
            className="px-2 py-0.5 rounded text-[11px] bg-foreground/10 text-foreground/80"
          >
            {s}
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between text-[11px] text-foreground/50">
        <span>
          희망{" "}
          <b className="text-foreground/85">{c.desiredSalaryBand || "—"}</b>
        </span>
        <span>{formatTimeAgo(c.submittedAt)}</span>
      </div>

      <div className="mt-3 pt-3 border-t border-card-border/50 flex items-center justify-between text-[11px] text-foreground/45">
        <span className="flex gap-2">
          {c.hasResume && <span>📄 이력서</span>}
          {c.hasCv && <span>📋 경력기술서</span>}
          {c.hasPortfolio && <span>📁 포트폴리오</span>}
        </span>
        {contactCount > 0 && (
          <span className="text-success">✓ 컨택 {contactCount}</span>
        )}
      </div>
    </button>
  );
}

function VisibilityBadge({ v }: { v: EmployerCandidateView["visibility"] }) {
  const map = {
    real: { label: "실명", cls: "text-success border-success/30" },
    initial: {
      label: "이니셜",
      cls: "text-foreground/60 border-card-border",
    },
    anonymous: {
      label: "익명",
      cls: "text-warning border-warning/30",
    },
  } as const;
  const x = map[v];
  return (
    <span className={`px-1.5 py-0.5 rounded text-[10px] border ${x.cls}`}>
      {x.label}
    </span>
  );
}

function EmptyState({
  candidates,
  onSeed,
}: {
  candidates: EmployerCandidateView[];
  onSeed: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-card-border bg-card-bg/20 py-16 px-6 text-center">
      <p className="text-foreground/60 text-sm mb-1">
        {candidates.length === 0
          ? "아직 등록된 프로필이 없어요"
          : "조건에 맞는 프로필이 없어요"}
      </p>
      <p className="text-xs text-foreground/40 mb-6">
        {candidates.length === 0
          ? "데모 데이터를 불러오면 바로 체험할 수 있어요."
          : "필터를 넓혀서 다시 검색해보세요."}
      </p>
      {candidates.length === 0 && (
        <button
          type="button"
          onClick={onSeed}
          className="glow-btn px-5 py-2 rounded-lg text-sm font-medium"
        >
          데모 데이터 불러오기
        </button>
      )}
    </div>
  );
}

// ── Detail modal ───────────────────────────────────────────
function DetailModal({
  c,
  onClose,
  onSubmitContact,
}: {
  c: EmployerCandidateView;
  onClose: () => void;
  onSubmitContact: (r: Omit<ContactRequest, "id" | "createdAt">) => void;
}) {
  const [mode, setMode] = useState<"view" | "contact">("view");
  const [message, setMessage] = useState("");
  const [employerName, setEmployerName] = useState("");

  const submit = () => {
    if (!employerName.trim() || !message.trim()) return;
    onSubmitContact({
      candidateId: c.id,
      employerName: employerName.trim(),
      message: message.trim(),
      status: "pending",
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] bg-background border border-card-border rounded-2xl overflow-hidden flex flex-col anim-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-card-border/60">
          <div>
            <p className="text-[11px] tracking-widest text-foreground/40">
              CANDIDATE PROFILE
            </p>
            <h3 className="text-base font-semibold mt-0.5">{c.displayName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-foreground/40 hover:text-foreground text-xl leading-none"
          >
            ×
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {mode === "view" ? (
            <>
              <InfoGrid
                items={[
                  ["경력", `${c.yearsExp}년`],
                  ["직무", c.jobCategory],
                  ["지역", c.region],
                  ["전 소속", c.displayCompany ?? "—"],
                  [
                    "근무 형태",
                    c.employmentTypes.map(employmentLabel).join(", ") || "—",
                  ],
                  ["희망 연봉", c.desiredSalaryBand || "—"],
                ]}
              />

              <div>
                <p className="text-xs tracking-widest text-foreground/40 mb-2">
                  STRENGTHS
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {c.strengths.map((s) => (
                    <span
                      key={s}
                      className="px-2.5 py-1 rounded-md text-xs bg-foreground/10 text-foreground/90"
                    >
                      {s}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs tracking-widest text-foreground/40 mb-2">
                  DOCUMENTS
                </p>
                <div className="space-y-1.5 text-sm">
                  <DocRow label="이력서" has={c.hasResume} />
                  <DocRow label="경력기술서" has={c.hasCv} />
                  <DocRow label="포트폴리오" has={c.hasPortfolio} />
                </div>
                <p className="text-[11px] text-foreground/40 mt-3">
                  * 첨부 파일은 컨택 요청 수락 시 열람 가능합니다.
                </p>
              </div>

              {c.visibility !== "real" && (
                <div className="rounded-lg border border-card-border/60 bg-card-bg/40 px-4 py-3 text-xs text-foreground/60">
                  실명·연락처는{" "}
                  {c.visibility === "anonymous"
                    ? "완전 익명 프로필"
                    : "이니셜 공개"}
                  이며, 지원자가 컨택 요청을 수락하면 공개됩니다.
                </div>
              )}
            </>
          ) : (
            <div className="space-y-5">
              <p className="text-sm text-foreground/70 leading-relaxed">
                지원자에게 전달될 컨택 메시지입니다. 지원자가 수락하면 연락처와
                문서가 공개됩니다.
              </p>
              <div>
                <label className="text-xs text-foreground/50 block mb-2">
                  회사/담당자
                </label>
                <input
                  value={employerName}
                  onChange={(e) => setEmployerName(e.target.value)}
                  placeholder="예: ABC 주식회사 · 채용담당 박OO"
                  className="w-full bg-card-bg border border-card-border rounded-lg px-4 py-2.5 text-sm outline-none focus:border-foreground/40"
                />
              </div>
              <div>
                <label className="text-xs text-foreground/50 block mb-2">
                  제안 메시지
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={6}
                  placeholder="포지션, 예상 조건, 관심 포인트를 간단히 적어주세요."
                  className="w-full bg-card-bg border border-card-border rounded-lg px-4 py-3 text-sm outline-none focus:border-foreground/40 resize-none"
                />
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-card-border/60 flex items-center justify-between gap-3">
          {mode === "view" ? (
            <>
              <p className="text-[11px] text-foreground/40">
                프로필 열람은 크레딧 1 차감
              </p>
              <button
                type="button"
                onClick={() => setMode("contact")}
                className="glow-btn px-5 py-2.5 rounded-lg text-sm font-medium"
              >
                컨택 요청하기
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMode("view")}
                className="text-sm text-foreground/60 hover:text-foreground"
              >
                ← 취소
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={!employerName.trim() || !message.trim()}
                className="glow-btn px-5 py-2.5 rounded-lg text-sm font-medium disabled:opacity-30 disabled:cursor-not-allowed"
              >
                컨택 요청 전송
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoGrid({ items }: { items: [string, string][] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-4">
      {items.map(([k, v]) => (
        <div key={k}>
          <p className="text-[11px] tracking-widest text-foreground/40 mb-1">
            {k.toUpperCase()}
          </p>
          <p className="text-sm text-foreground/90">{v}</p>
        </div>
      ))}
    </div>
  );
}

function DocRow({ label, has }: { label: string; has: boolean }) {
  return (
    <div className="flex items-center justify-between py-1.5 border-b border-card-border/30 last:border-0">
      <span className="text-foreground/75">{label}</span>
      <span
        className={has ? "text-success text-xs" : "text-foreground/30 text-xs"}
      >
        {has ? "첨부됨" : "없음"}
      </span>
    </div>
  );
}

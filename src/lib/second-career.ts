// 세컨드 커리어 공유 타입 · 스토리지 · 익명화
// 법적 가드: 기업 노출 데이터에 직전 연봉은 절대 포함되지 않는다.

import { getSupabase } from "./supabase";

export type Visibility = "real" | "initial" | "anonymous";

export interface CandidateProfile {
  consented: boolean;
  yearsExp: string;
  jobCategory: string;
  region: string;
  employmentTypes: string[];
  prevSalaryBand: string; // 내부 전용
  desiredSalaryBand: string;
  strengths: string[];
  resumeName: string;
  cvName: string;
  portfolioName: string;
  visibility: Visibility;
  submittedAt?: number;
  id?: string;
  name?: string;
  prevCompany?: string;
}

// 기업 대시보드 노출용 — 직전 연봉 키 자체가 없음 (타입 수준에서 차단)
export interface EmployerCandidateView {
  id: string;
  displayName: string;
  displayCompany: string | null;
  yearsExp: number;
  jobCategory: string;
  region: string;
  employmentTypes: string[];
  desiredSalaryBand: string;
  strengths: string[];
  visibility: Visibility;
  hasResume: boolean;
  hasCv: boolean;
  hasPortfolio: boolean;
  submittedAt: number;
}

export interface ContactRequest {
  id: string;
  candidateId: string;
  employerName: string;
  message: string;
  status: "pending" | "accepted" | "declined";
  createdAt: number;
}

// ── localStorage 키 (폴백용) ────────────────────────────────
const SUBMISSIONS_KEY = "secondCareer.submissions";
const CONTACTS_KEY = "secondCareer.contactRequests";

// ── Supabase CRUD ──────────────────────────────────────────
// 모든 함수는 Supabase 연결이 없으면 localStorage로 폴백.

/** 지원자 프로필 제출 (온보딩 → DB) */
export async function submitCandidate(
  p: CandidateProfile,
  files?: { resume?: File; cv?: File; portfolio?: File }
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const sb = getSupabase();
  if (!sb) return submitCandidateLocal(p);

  // 1) 파일 업로드
  const bucket = "second-career-docs";
  const ts = Date.now();
  const uploadFile = async (file: File | undefined, prefix: string) => {
    if (!file) return null;
    const path = `${prefix}/${ts}_${file.name}`;
    const { error } = await sb.storage.from(bucket).upload(path, file);
    return error ? null : path;
  };

  const [resumePath, cvPath, portfolioPath] = await Promise.all([
    uploadFile(files?.resume, "resumes"),
    uploadFile(files?.cv, "cvs"),
    uploadFile(files?.portfolio, "portfolios"),
  ]);

  // 2) DB insert
  const { data, error } = await sb
    .from("second_career_candidates")
    .insert({
      consented: p.consented,
      years_experience: parseInt(p.yearsExp || "0", 10),
      job_category: p.jobCategory,
      region: p.region,
      employment_types: p.employmentTypes,
      prev_salary_band: p.prevSalaryBand,
      desired_salary_band: p.desiredSalaryBand,
      strengths: p.strengths,
      resume_path: resumePath,
      cv_path: cvPath,
      portfolio_path: portfolioPath,
      resume_name: p.resumeName || null,
      cv_name: p.cvName || null,
      portfolio_name: p.portfolioName || null,
      visibility: p.visibility,
      applicant_name: p.name || null,
      prev_company: p.prevCompany || null,
      status: "pending",
    })
    .select("id")
    .single();

  if (error) return { ok: false, error: error.message };
  return { ok: true, id: data.id };
}

function submitCandidateLocal(p: CandidateProfile): { ok: boolean; id: string } {
  try {
    const list = JSON.parse(
      localStorage.getItem(SUBMISSIONS_KEY) ?? "[]"
    );
    const id = `local-${Date.now()}`;
    list.push({ ...p, id, submittedAt: Date.now() });
    localStorage.setItem(SUBMISSIONS_KEY, JSON.stringify(list));
    return { ok: true, id };
  } catch {
    return { ok: false as boolean, id: "" } as { ok: boolean; id: string };
  }
}

/** 기업 대시보드: active 프로필 조회 (기업용 안전 뷰 사용) */
export async function fetchCandidatesForEmployer(): Promise<EmployerCandidateView[]> {
  const sb = getSupabase();
  if (!sb) return loadCandidatesLocal().map(toEmployerView);

  // 기업용 뷰: prev_salary_band가 애초에 없는 뷰
  const { data, error } = await sb
    .from("second_career_candidates_employer")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) return loadCandidatesLocal().map(toEmployerView);

  return (data as DbEmployerRow[]).map(dbRowToEmployerView);
}

interface DbEmployerRow {
  id: string;
  created_at: string;
  years_experience: number;
  job_category: string;
  region: string;
  employment_types: string[];
  desired_salary_band: string;
  strengths: string[];
  resume_name: string | null;
  cv_name: string | null;
  portfolio_name: string | null;
  visibility: Visibility;
  display_name: string | null;
  display_company: string | null;
  status: string;
}

function dbRowToEmployerView(r: DbEmployerRow): EmployerCandidateView {
  return {
    id: r.id,
    displayName:
      r.display_name || `${r.years_experience}년차 ${r.job_category} 전문가`,
    displayCompany: r.display_company,
    yearsExp: r.years_experience,
    jobCategory: r.job_category,
    region: r.region,
    employmentTypes: r.employment_types ?? [],
    desiredSalaryBand: r.desired_salary_band,
    strengths: r.strengths ?? [],
    visibility: r.visibility,
    hasResume: !!r.resume_name,
    hasCv: !!r.cv_name,
    hasPortfolio: !!r.portfolio_name,
    submittedAt: new Date(r.created_at).getTime(),
  };
}

/** 컨택 요청 조회 */
export async function fetchContactRequests(): Promise<ContactRequest[]> {
  const sb = getSupabase();
  if (!sb) return loadContactRequestsLocal();

  const { data, error } = await sb
    .from("second_career_contacts")
    .select("*")
    .order("created_at", { ascending: false });

  if (error || !data) return loadContactRequestsLocal();

  return data.map((r: { id: string; candidate_id: string; employer_name: string; message: string; status: string; created_at: string }) => ({
    id: r.id,
    candidateId: r.candidate_id,
    employerName: r.employer_name,
    message: r.message,
    status: r.status as ContactRequest["status"],
    createdAt: new Date(r.created_at).getTime(),
  }));
}

/** 컨택 요청 제출 */
export async function submitContactRequest(
  req: Omit<ContactRequest, "id" | "createdAt">
): Promise<{ ok: boolean; error?: string }> {
  const sb = getSupabase();
  if (!sb) {
    saveContactRequestLocal({
      ...req,
      id: `req-${Date.now()}`,
      createdAt: Date.now(),
    });
    return { ok: true };
  }

  const { error } = await sb.from("second_career_contacts").insert({
    candidate_id: req.candidateId,
    employer_name: req.employerName,
    message: req.message,
    status: req.status,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

// ── localStorage 폴백 (Supabase 미연결 시) ──────────────────
function loadCandidatesLocal(): CandidateProfile[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SUBMISSIONS_KEY);
    const list = raw ? (JSON.parse(raw) as CandidateProfile[]) : [];
    return list.map((c, i) => ({
      ...c,
      id: c.id ?? `local-${c.submittedAt ?? i}`,
    }));
  } catch {
    return [];
  }
}

function loadContactRequestsLocal(): ContactRequest[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(CONTACTS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveContactRequestLocal(req: ContactRequest) {
  try {
    const list = loadContactRequestsLocal();
    list.push(req);
    localStorage.setItem(CONTACTS_KEY, JSON.stringify(list));
  } catch {}
}

// 이전 호환: 기존 employer/page.tsx에서 사용 중인 동기 함수들 유지
export function loadCandidates(): CandidateProfile[] {
  return loadCandidatesLocal();
}
export function loadContactRequests(): ContactRequest[] {
  return loadContactRequestsLocal();
}
export function saveContactRequest(req: ContactRequest) {
  saveContactRequestLocal(req);
}

// ── 익명화 ──────────────────────────────────────────────────
// 기업 측에 노출되는 모든 데이터는 반드시 이 함수를 거쳐야 한다.
export function toEmployerView(p: CandidateProfile): EmployerCandidateView {
  const years = parseInt(p.yearsExp || "0", 10);
  const id = p.id ?? `local-${p.submittedAt ?? Date.now()}`;

  let displayName: string;
  let displayCompany: string | null;

  switch (p.visibility) {
    case "real":
      displayName = p.name || `${years}년차 ${p.jobCategory}`;
      displayCompany = p.prevCompany ?? null;
      break;
    case "initial":
      displayName = p.name
        ? `${p.name.charAt(0)} ${inferTitle(years)}`
        : `${inferTitle(years)} · ${p.jobCategory}`;
      displayCompany = p.prevCompany ? maskCompany(p.prevCompany) : null;
      break;
    case "anonymous":
    default:
      displayName = `${years}년차 ${p.jobCategory} 전문가`;
      displayCompany = null;
      break;
  }

  return {
    id,
    displayName,
    displayCompany,
    yearsExp: years,
    jobCategory: p.jobCategory,
    region: p.region,
    employmentTypes: p.employmentTypes,
    desiredSalaryBand: p.desiredSalaryBand,
    strengths: p.strengths,
    visibility: p.visibility,
    hasResume: !!p.resumeName,
    hasCv: !!p.cvName,
    hasPortfolio: !!p.portfolioName,
    submittedAt: p.submittedAt ?? 0,
  };
}

function inferTitle(years: number): string {
  if (years >= 20) return "임원급";
  if (years >= 15) return "시니어";
  if (years >= 8) return "매니저";
  return "실무자";
}

function maskCompany(name: string): string {
  // "삼성전자" → "대기업 A", "스타트업" → 원문 유지 (단순 프로토타입 규칙)
  const hint = /(전자|은행|카드|증권|보험|생명|화재|캐피탈)/.test(name)
    ? "대기업"
    : name.length >= 3
      ? "중견기업"
      : "스타트업";
  return `${hint} A`;
}

// ── 라벨 ────────────────────────────────────────────────────
export const EMPLOYMENT_LABELS: Record<string, string> = {
  fulltime: "정규직",
  contract: "계약직",
  project: "프로젝트",
  advisory: "자문",
  parttime: "파트타임",
};

export function employmentLabel(key: string) {
  return EMPLOYMENT_LABELS[key] ?? key;
}

export function formatTimeAgo(ts: number): string {
  if (!ts) return "";
  const diff = Date.now() - ts;
  const h = Math.floor(diff / 3600000);
  if (h < 1) return "방금 전";
  if (h < 24) return `${h}시간 전`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}일 전`;
  return `${Math.floor(d / 7)}주 전`;
}

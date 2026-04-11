/**
 * Supabase jobs 테이블에서 공고 데이터를 로드하는 모듈.
 *
 * 원래 ~/.openclaw/workspace/jobs/data/ 로컬 파일을 읽었으나,
 * Vercel 배포에서는 해당 파일이 없으므로 Supabase로 이관.
 * 로컬 OpenClaw 크론잡 → sync-supabase.js 로 Supabase 업로드 → find/가 읽음
 */
import { getSupabase } from "./supabase";
import type { Job } from "./jobs";

// 플랫폼별 표시 이름
const PLATFORM_NAMES: Record<string, string> = {
  saramin: "사람인",
  jobkorea: "잡코리아",
  wanted: "원티드",
  incruit: "인크루트",
  remember: "리멤버",
  linkedin: "링크드인",
};

interface JobRow {
  rec_idx: string;
  platform: string;
  position_id: string;
  position_name: string | null;
  title: string;
  company: string;
  location: string | null;
  experience: string | null;
  education: string | null;
  employ_type: string | null;
  salary: string | null;
  deadline: string | null;
  url: string;
  fetched_at: string | null;
}

/**
 * 급여 문자열을 파싱해서 min/max (만원 단위)로 변환.
 */
function parseSalary(salary: string | null): { min: number; max: number } {
  if (!salary) return { min: 0, max: 0 };
  const clean = salary.replace(/,/g, "");
  const nums = clean.match(/\d{3,5}/g);
  if (!nums || nums.length === 0) return { min: 0, max: 0 };
  const min = Number(nums[0]);
  const max = nums.length >= 2 ? Number(nums[1]) : min;
  return { min, max };
}

/**
 * 고용형태 문자열을 Job["type"]으로 매핑.
 */
function mapEmployType(employType: string | null): Job["type"] {
  if (!employType) return "정규직";
  if (employType.includes("계약")) return "계약직";
  if (employType.includes("알바") || employType.includes("아르바이트")) return "알바";
  if (employType.includes("파트")) return "파트타임";
  return "정규직";
}

/**
 * JobRow → Job 변환.
 */
function convertToJob(row: JobRow): Job {
  const { min, max } = parseSalary(row.salary);
  const tags: string[] = [];
  if (row.experience) tags.push(row.experience);
  if (row.education) tags.push(row.education);
  if (row.position_name) tags.push(row.position_name);

  return {
    id: `${row.platform}-${row.rec_idx}`,
    title: row.title,
    company: row.company,
    location: row.location || "",
    salary: row.salary || "협의",
    salaryMin: min,
    salaryMax: max,
    type: mapEmployType(row.employ_type),
    tags,
    missingSkills: [],
    description: "",
    url: row.url,
    postedAt: row.deadline || "",
    source: PLATFORM_NAMES[row.platform] ?? row.platform,
  };
}

// 간단한 메모리 캐시 — 동일 요청에서 여러 번 호출되는 걸 방지
let cache: { jobs: Job[]; ts: number } | null = null;
const CACHE_TTL_MS = 60 * 1000; // 60초

/**
 * Supabase에서 전체 공고 데이터 로드 (Job[] 반환).
 * 페이지네이션으로 전체 행 fetch — Supabase 기본 limit 1000.
 */
export async function loadCronJobs(): Promise<Job[]> {
  if (cache && Date.now() - cache.ts < CACHE_TTL_MS) {
    return cache.jobs;
  }

  const supabase = getSupabase();
  if (!supabase) {
    console.warn("[cron-jobs] Supabase not configured");
    return [];
  }

  const jobs: Job[] = [];
  const pageSize = 1000;
  let offset = 0;

  // 전체 fetch (많아야 수천 건이므로 페이지네이션으로 모두 가져옴)
  for (let i = 0; i < 20; i++) {
    // 안전 상한 20페이지 = 20,000건
    const { data, error } = await supabase
      .from("jobs")
      .select(
        "rec_idx,platform,position_id,position_name,title,company,location,experience,education,employ_type,salary,deadline,url,fetched_at"
      )
      .range(offset, offset + pageSize - 1)
      .order("updated_at", { ascending: false });

    if (error) {
      console.error("[cron-jobs] supabase fetch failed:", error.message);
      break;
    }

    const rows = (data ?? []) as JobRow[];
    for (const row of rows) {
      if (!row.title || !row.company || !row.url) continue;
      jobs.push(convertToJob(row));
    }

    if (rows.length < pageSize) break; // 마지막 페이지
    offset += pageSize;
  }

  cache = { jobs, ts: Date.now() };
  return jobs;
}

/**
 * 크론잡 데이터의 메타 정보.
 */
export async function getCronJobsInfo(): Promise<{
  total: number;
  platforms: string[];
  lastFetchedAt: string | null;
}> {
  const jobs = await loadCronJobs();
  const platforms = new Set<string>();
  for (const job of jobs) {
    if (job.source) platforms.add(job.source);
  }

  const supabase = getSupabase();
  let lastFetchedAt: string | null = null;
  if (supabase) {
    const { data } = await supabase
      .from("jobs")
      .select("fetched_at")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .single();
    lastFetchedAt = (data as { fetched_at: string } | null)?.fetched_at ?? null;
  }

  return {
    total: jobs.length,
    platforms: Array.from(platforms),
    lastFetchedAt,
  };
}

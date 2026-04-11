import { matchJobs, MOCK_JOBS, type Job } from "@/lib/jobs";
import { getCachedJobs } from "@/lib/job-cache";
import { loadCronJobs } from "@/lib/cron-jobs";
import { deduplicateJobs } from "@/lib/scrapers/dedup";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { role, salary, region } = body;

  if (!role || !salary || !region) {
    return Response.json(
      { error: "직무, 희망급여, 지역을 모두 입력해주세요." },
      { status: 400 }
    );
  }

  const desiredSalary = Number(salary);

  // 소스 1: 크론잡이 수집한 공고 (4개 플랫폼 × 11개 포지션) — Supabase에서 로드
  const cronJobs = await loadCronJobs();
  // 소스 2: 실시간 스크래핑 캐시
  const cachedJobs = getCachedJobs();

  // 두 소스 합친 후 중복 제거
  let jobList: Job[];
  let dataSource: "real" | "mock";
  const sourcePlatforms = new Set<string>();

  if (cronJobs.length > 0 || cachedJobs.length > 0) {
    const merged = [...cronJobs, ...cachedJobs];
    jobList = deduplicateJobs(merged);
    dataSource = "real";
    for (const job of jobList) {
      if (job.source) sourcePlatforms.add(job.source);
      if (job.sources) job.sources.forEach((s) => sourcePlatforms.add(s));
    }
  } else {
    jobList = MOCK_JOBS;
    dataSource = "mock";
  }

  const results = matchJobs(role, desiredSalary, region, jobList);

  return Response.json({
    results,
    dataSource,
    totalJobs: jobList.length,
    platforms: Array.from(sourcePlatforms),
    cronJobsCount: cronJobs.length,
    cachedJobsCount: cachedJobs.length,
  });
}

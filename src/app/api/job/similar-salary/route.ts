import {
  findSimilarJobs,
  computeSalaryDistribution,
  extractValidSalaries,
  getJobRepresentativeSalary,
  groupSalaryByExperience,
  MOCK_JOBS,
  type Job,
  type SalaryDistribution,
} from "@/lib/jobs";
import { getCachedJobs } from "@/lib/job-cache";
import { loadCronJobs } from "@/lib/cron-jobs";
import { deduplicateJobs } from "@/lib/scrapers/dedup";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

/**
 * 유사 공고 연봉 분포 API.
 * POST { job, role, region }
 *  - job: 기준 공고 (자기 자신 분포에서 제외)
 *  - role, region: 유저 원 검색 조건 (없으면 기준 공고의 title/location에서 도출)
 * 응답: { stats, sampleSize, thisJobValue, percentile, meta }
 */
export async function POST(request: NextRequest) {
  let job: Job;
  let role: string;
  let region: string;

  try {
    const body = await request.json();
    job = body.job;
    role = (body.role ?? "").trim();
    region = (body.region ?? "").trim();
    if (!job?.id) {
      return Response.json({ error: "job 정보가 필요합니다." }, { status: 400 });
    }
  } catch {
    return Response.json({ error: "잘못된 요청 형식입니다." }, { status: 400 });
  }

  // role/region이 비었으면 기준 공고 자체에서 가장 단순하게 추출
  if (!role) role = job.title;
  if (!region) region = job.location.split(" ")[0] ?? "";

  // 공고 풀 로드 — /api/match 와 동일한 소스 사용
  const cronJobs = await loadCronJobs();
  const cachedJobs = getCachedJobs();
  let jobList: Job[];
  if (cronJobs.length > 0 || cachedJobs.length > 0) {
    jobList = deduplicateJobs([...cronJobs, ...cachedJobs]);
  } else {
    jobList = MOCK_JOBS;
  }

  const { jobs: similar, meta: filterMeta } = findSimilarJobs(job, role, region, jobList);
  const stats: SalaryDistribution | null = computeSalaryDistribution(similar);

  // 이 공고의 대표 연봉값 + percentile (이상치 제거된 유효 샘플 기준)
  const thisValue = getJobRepresentativeSalary(job);
  const validSamples = extractValidSalaries(similar);
  let percentile: number | null = null;
  if (stats && thisValue != null && validSamples.length > 0) {
    const below = validSamples.filter((v) => v <= thisValue).length;
    percentile = Math.round((below / validSamples.length) * 100);
  }

  // 경력 구간별 연봉 밴드 (experience band 필터 해제 상태로 전체 그룹핑)
  const experienceBands = groupSalaryByExperience(job, role, region, jobList);

  return Response.json({
    stats,
    sampleSize: stats?.count ?? 0,         // 이상치 제거 후 유효 샘플
    totalSimilar: similar.length,           // 필터링 전 전체 유사 공고 수
    thisJobValue: thisValue,
    percentile,
    experienceBands,
    meta: {
      role,
      region,
      poolSize: jobList.length,
      filters: {
        employmentType: filterMeta.employmentTypeMatched ? job.type : null,
        experienceBand: filterMeta.bandMatched ? true : false,
        tagOverlap: filterMeta.tagOverlapRequired,
      },
    },
  });
}

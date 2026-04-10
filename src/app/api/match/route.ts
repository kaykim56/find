import { matchJobs, MOCK_JOBS } from "@/lib/jobs";
import { getCachedJobs } from "@/lib/job-cache";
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

  // 캐시된 실제 공고 사용 (없으면 목업 데이터)
  const cachedJobs = getCachedJobs();
  const jobList = cachedJobs.length > 0 ? cachedJobs : MOCK_JOBS;
  const dataSource = cachedJobs.length > 0 ? "real" : "mock";

  const results = matchJobs(role, desiredSalary, region, jobList);

  return Response.json({ results, dataSource, totalJobs: jobList.length });
}

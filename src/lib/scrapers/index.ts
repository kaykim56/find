import type { Browser } from "playwright";
import type { Job } from "../jobs";
import { fetchWantedJobs } from "./wanted";
import { scrapeJobplanet } from "./jobplanet";
import { scrapeIncruit } from "./incruit";
import { deduplicateJobs } from "./dedup";

export interface ScrapeResult {
  jobs: Job[];
  rawCount: number;
  sourceStats: Record<string, number>;
  errors: Record<string, string>;
}

export async function scrapeAll(browser: Browser, keyword: string = ""): Promise<ScrapeResult> {
  const sources = ["wanted", "jobplanet", "incruit"] as const;

  const [wantedResult, jobplanetResult, incruitResult] = await Promise.allSettled([
    fetchWantedJobs(keyword),
    scrapeJobplanet(browser),
    scrapeIncruit(browser),
  ]);

  const allJobs: Job[] = [];
  const sourceStats: Record<string, number> = {};
  const errors: Record<string, string> = {};

  const results = [wantedResult, jobplanetResult, incruitResult];
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    const name = sources[i];
    if (r.status === "fulfilled") {
      sourceStats[name] = r.value.length;
      allJobs.push(...r.value);
      console.log(`[${name}] ${r.value.length}개 수집`);
    } else {
      errors[name] = (r.reason as Error)?.message ?? "알 수 없는 오류";
      sourceStats[name] = 0;
      console.error(`[${name}] 실패:`, errors[name]);
    }
  }

  const rawCount = allJobs.length;
  const jobs = deduplicateJobs(allJobs);
  console.log(`[스크래퍼] 원본 ${rawCount}개 → 중복제거 후 ${jobs.length}개`);

  return { jobs, rawCount, sourceStats, errors };
}

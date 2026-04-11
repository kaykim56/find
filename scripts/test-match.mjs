// 매칭 로직 단독 테스트
import { loadCronJobs } from "../src/lib/cron-jobs.ts";
import { matchJobs } from "../src/lib/jobs.ts";

const jobs = loadCronJobs();
console.log(`로드된 공고: ${jobs.length}`);

// 프론트엔드 관련 공고 몇 개 샘플
const frontendSample = jobs.filter(j => j.title.includes("프론트엔드")).slice(0, 3);
console.log("\n== 프론트엔드 공고 샘플 ==");
frontendSample.forEach(j => {
  console.log(`- ${j.title.slice(0,50)}`);
  console.log(`  tags: ${JSON.stringify(j.tags)}`);
});

// 매칭 테스트
const results = matchJobs("프론트엔드", 5000, "서울", jobs);
console.log(`\n== 매칭 결과: ${results.length}개 ==`);
results.forEach((r, i) => {
  console.log(`${i+1}. [${r.score}] ${r.job.title.slice(0,50)} | ${r.job.source}`);
});

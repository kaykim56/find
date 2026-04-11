// 매칭 로직 단독 테스트
import { loadCronJobs } from "../src/lib/cron-jobs";
import { matchJobs } from "../src/lib/jobs";

async function main() {
const jobs = await loadCronJobs();
console.log(`로드된 공고: ${jobs.length}`);

const frontendSample = jobs.filter(j => j.title.includes("프론트엔드")).slice(0, 3);
console.log("\n== 프론트엔드 공고 샘플 ==");
frontendSample.forEach(j => {
  console.log(`- ${j.title.slice(0,50)}`);
  console.log(`  tags: ${JSON.stringify(j.tags)}`);
});

// 테스트 케이스
const tests = [
  { role: "광고영업", salary: 5000, region: "서울" },
  { role: "프론트엔드", salary: 5000, region: "서울" },
  { role: "백엔드", salary: 6000, region: "판교" },
];

for (const t of tests) {
  const results = matchJobs(t.role, t.salary, t.region, jobs);
  console.log(`\n== ${t.role} / ${t.salary}만원 / ${t.region} → ${results.length}개 ==`);
  results.slice(0, 5).forEach((r, i) => {
    const jobMax = r.job.salaryMax;
    const salaryInfo = jobMax > 0 ? `${jobMax}만` : "미공개";
    const good = jobMax >= t.salary ? "✓" : jobMax > 0 ? "✗" : "-";
    console.log(`${i+1}. [${r.score}] ${good} ${r.job.title.slice(0,40)} | ${r.job.company.slice(0,15)} | ${salaryInfo} | ${r.job.location}`);
  });
}
}

main().catch(console.error);

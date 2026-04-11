/**
 * OpenClaw 크론잡이 수집한 공고 데이터를 로드하는 모듈.
 *
 * 데이터 경로: ~/.openclaw/workspace/jobs/data/{platform}/{position}/latest.json
 * 4개 플랫폼(saramin, jobkorea, wanted, incruit) × 11개 포지션
 */
import fs from "fs";
import path from "path";
import os from "os";
import type { Job } from "./jobs";

const CRON_DATA_DIR = path.join(os.homedir(), ".openclaw", "workspace", "jobs", "data");

// 플랫폼별 표시 이름
const PLATFORM_NAMES: Record<string, string> = {
  saramin: "사람인",
  jobkorea: "잡코리아",
  wanted: "원티드",
  incruit: "인크루트",
  remember: "리멤버",
  linkedin: "링크드인",
};

interface CronJobEntry {
  recIdx: string;
  title: string;
  company: string;
  location: string;
  experience: string;
  education: string;
  employType: string;
  salary: string;
  deadline: string;
  url: string;
  platform: string;
}

interface CronJobFile {
  fetchedAt: string;
  platform: string;
  position: string;
  positionName: string;
  keyword: string;
  totalCount: number;
  newCount: number;
  jobs: CronJobEntry[];
}

/**
 * 급여 문자열을 파싱해서 min/max (만원 단위)로 변환.
 * 예: "5,000~7,000만원" → {min: 5000, max: 7000}
 * 예: "연봉 4000만원" → {min: 4000, max: 4000}
 * 정보 없음 → {min: 0, max: 0}
 */
function parseSalary(salary: string): { min: number; max: number } {
  if (!salary) return { min: 0, max: 0 };
  const clean = salary.replace(/,/g, "");
  const nums = clean.match(/\d{3,5}/g); // 3~5자리 숫자 (만원 단위)
  if (!nums || nums.length === 0) return { min: 0, max: 0 };
  const min = Number(nums[0]);
  const max = nums.length >= 2 ? Number(nums[1]) : min;
  return { min, max };
}

/**
 * 고용형태 문자열을 Job["type"]으로 매핑.
 */
function mapEmployType(employType: string): Job["type"] {
  if (!employType) return "정규직";
  if (employType.includes("계약")) return "계약직";
  if (employType.includes("알바") || employType.includes("아르바이트")) return "알바";
  if (employType.includes("파트")) return "파트타임";
  return "정규직";
}

/**
 * CronJobEntry → Job 변환.
 */
function convertToJob(entry: CronJobEntry, position: string): Job {
  const { min, max } = parseSalary(entry.salary);
  const tags: string[] = [];
  if (entry.experience) tags.push(entry.experience);
  if (entry.education) tags.push(entry.education);
  if (position) tags.push(position);

  return {
    id: `${entry.platform}-${entry.recIdx}`,
    title: entry.title,
    company: entry.company,
    location: entry.location || "",
    salary: entry.salary || "협의",
    salaryMin: min,
    salaryMax: max,
    type: mapEmployType(entry.employType),
    tags,
    missingSkills: [],
    description: "",
    url: entry.url,
    postedAt: entry.deadline || "",
    source: PLATFORM_NAMES[entry.platform] ?? entry.platform,
  };
}

/**
 * 크론잡 데이터 디렉토리에서 모든 latest.json을 읽어 Job[]로 반환.
 */
export function loadCronJobs(): Job[] {
  if (!fs.existsSync(CRON_DATA_DIR)) {
    return [];
  }

  const jobs: Job[] = [];

  try {
    const platforms = fs.readdirSync(CRON_DATA_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    for (const platform of platforms) {
      const platformDir = path.join(CRON_DATA_DIR, platform);
      const positions = fs.readdirSync(platformDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

      for (const position of positions) {
        const latestPath = path.join(platformDir, position, "latest.json");
        if (!fs.existsSync(latestPath)) continue;

        try {
          const raw = fs.readFileSync(latestPath, "utf-8");
          const data: CronJobFile = JSON.parse(raw);
          if (!Array.isArray(data.jobs)) continue;

          for (const entry of data.jobs) {
            // 필수 필드 검증
            if (!entry.title || !entry.company || !entry.url) continue;
            jobs.push(convertToJob(entry, data.positionName || position));
          }
        } catch (err) {
          console.error(`[cron-jobs] 파싱 실패: ${latestPath}`, err);
        }
      }
    }
  } catch (err) {
    console.error("[cron-jobs] 디렉토리 읽기 실패:", err);
  }

  return jobs;
}

/**
 * 크론잡 데이터의 메타 정보.
 */
export function getCronJobsInfo(): {
  total: number;
  platforms: string[];
  lastFetchedAt: string | null;
} {
  if (!fs.existsSync(CRON_DATA_DIR)) {
    return { total: 0, platforms: [], lastFetchedAt: null };
  }

  let total = 0;
  const platformSet = new Set<string>();
  let lastFetchedAt: string | null = null;

  try {
    const platforms = fs.readdirSync(CRON_DATA_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    for (const platform of platforms) {
      const platformDir = path.join(CRON_DATA_DIR, platform);
      const positions = fs.readdirSync(platformDir, { withFileTypes: true })
        .filter((d) => d.isDirectory())
        .map((d) => d.name);

      for (const position of positions) {
        const latestPath = path.join(platformDir, position, "latest.json");
        if (!fs.existsSync(latestPath)) continue;
        try {
          const data: CronJobFile = JSON.parse(fs.readFileSync(latestPath, "utf-8"));
          total += Array.isArray(data.jobs) ? data.jobs.length : 0;
          platformSet.add(PLATFORM_NAMES[platform] ?? platform);
          if (data.fetchedAt && (!lastFetchedAt || data.fetchedAt > lastFetchedAt)) {
            lastFetchedAt = data.fetchedAt;
          }
        } catch { /* 무시 */ }
      }
    }
  } catch { /* 무시 */ }

  return { total, platforms: Array.from(platformSet), lastFetchedAt };
}

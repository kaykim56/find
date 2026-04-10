import fs from "fs";
import path from "path";
import type { Job } from "./jobs";

const CACHE_FILE = path.join(process.cwd(), ".scraped-jobs.json");
const CACHE_TTL = 30 * 60 * 1000; // 30분

interface CacheData {
  jobs: Job[];
  timestamp: number;
  rawCount: number;
}

export function getCachedJobs(): Job[] {
  try {
    if (!fs.existsSync(CACHE_FILE)) return [];
    const data: CacheData = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
    if (Date.now() - data.timestamp > CACHE_TTL) return [];
    return data.jobs;
  } catch {
    return [];
  }
}

export function setCachedJobs(jobs: Job[], rawCount: number): void {
  const data: CacheData = { jobs, timestamp: Date.now(), rawCount };
  fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export function getCacheInfo(): {
  hasCached: boolean;
  timestamp: number;
  total: number;
  rawCount: number;
  expired: boolean;
} {
  try {
    if (!fs.existsSync(CACHE_FILE))
      return { hasCached: false, timestamp: 0, total: 0, rawCount: 0, expired: true };
    const data: CacheData = JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
    const expired = Date.now() - data.timestamp > CACHE_TTL;
    return {
      hasCached: !expired,
      timestamp: data.timestamp,
      total: data.jobs.length,
      rawCount: data.rawCount,
      expired,
    };
  } catch {
    return { hasCached: false, timestamp: 0, total: 0, rawCount: 0, expired: true };
  }
}

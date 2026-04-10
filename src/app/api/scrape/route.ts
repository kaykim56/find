import { getCacheInfo, setCachedJobs } from "@/lib/job-cache";

export const dynamic = "force-dynamic";

// 모듈 수준 스크래핑 상태 (Next.js dev 단일 프로세스에서 유지)
let scraping = false;
let progress: string[] = [];
let lastError = "";

export async function GET() {
  return Response.json({
    ...getCacheInfo(),
    scraping,
    progress,
    lastError,
  });
}

export async function POST() {
  if (scraping) {
    return Response.json({ message: "스크래핑 진행 중", scraping: true, progress });
  }

  // 백그라운드에서 스크래핑 시작 (응답은 즉시 반환)
  void runScraping();

  return Response.json({ message: "스크래핑 시작됨", scraping: true });
}

async function runScraping() {
  scraping = true;
  progress = ["원티드 수집 중...", "잡플래닛 수집 중...", "인크루트 수집 중..."];
  lastError = "";

  try {
    const { chromium } = await import("playwright");
    const { scrapeAll } = await import("@/lib/scrapers");

    console.log("[scrape] 브라우저 실행 중...");
    const browser = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });

    try {
      const result = await scrapeAll(browser);

      setCachedJobs(result.jobs, result.rawCount);

      const statParts = Object.entries(result.sourceStats).map(
        ([src, cnt]) => `${src} ${cnt}개`
      );
      progress = [
        `완료 · 총 ${result.jobs.length}개 공고 (중복제거 후)`,
        `수집: ${statParts.join(" | ")}`,
        ...(Object.keys(result.errors).length
          ? [`실패: ${Object.keys(result.errors).join(", ")}`]
          : []),
      ];

      console.log("[scrape] 완료:", result.jobs.length, "개");
    } finally {
      await browser.close();
    }
  } catch (err) {
    const msg = (err as Error).message ?? String(err);
    console.error("[scrape] 치명적 오류:", msg);
    lastError = msg;
    progress = [`오류 발생: ${msg}`];
  } finally {
    scraping = false;
  }
}

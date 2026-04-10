// 잡코리아 / 알바몬 / 잡플래닛 내부 API 엔드포인트 탐지 (2차: 인터랙션 포함)
import { chromium } from "playwright";

const TARGETS = [
  {
    name: "jobkorea-mobile",
    url: "https://m.jobkorea.co.kr/Search/?stext=%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C&tabType=recruit",
    interact: async (page) => {
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => window.scrollBy(0, 1500));
        await page.waitForTimeout(900);
      }
    },
  },
  {
    name: "jobkorea-pc-paginate",
    url: "https://www.jobkorea.co.kr/Search/?stext=%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C&tabType=recruit",
    interact: async (page) => {
      // 정렬 변경으로 XHR 트리거 시도
      await page.waitForTimeout(2000);
      const sortBtn = await page.$('[class*="sort"] button, .sort button, select[name*="sort"]');
      if (sortBtn) {
        await sortBtn.click().catch(() => undefined);
        await page.waitForTimeout(1500);
      }
      // 2페이지로 이동 시도
      const page2 = await page.$('a[href*="Page_No=2"], a[href*="page=2"], .pagination a:nth-child(3)');
      if (page2) {
        await page2.click().catch(() => undefined);
        await page.waitForTimeout(2500);
      }
    },
  },
  {
    name: "albamon-mobile",
    url: "https://m.albamon.com/jobs/total?keyword=%EC%B9%B4%ED%8E%98",
    interact: async (page) => {
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => window.scrollBy(0, 1500));
        await page.waitForTimeout(900);
      }
    },
  },
  {
    name: "albamon-pc-paginate",
    url: "https://www.albamon.com/total-search?keyword=%EC%B9%B4%ED%8E%98",
    interact: async (page) => {
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => window.scrollBy(0, 1500));
        await page.waitForTimeout(900);
      }
      // 페이지네이션 클릭 시도
      const next = await page.$('button[aria-label*="다음"], a[aria-label*="다음"], [class*="pagination"] button:last-child');
      if (next) {
        await next.click().catch(() => undefined);
        await page.waitForTimeout(2500);
      }
    },
  },
  {
    name: "jobplanet",
    url: "https://www.jobplanet.co.kr/search/job?query=%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C",
    interact: async (page) => {
      for (let i = 0; i < 6; i++) {
        await page.evaluate(() => window.scrollBy(0, 1500));
        await page.waitForTimeout(900);
      }
    },
  },
];

const INTERESTING = /\/(api|ajax|graphql|v\d|json|list|search|recruit|jobs?|bff|gi)/i;
const STATIC_EXT = /\.(js|css|png|jpg|jpeg|gif|webp|svg|ico|woff2?|ttf|eot|mp4)(\?|$)/i;
const NOISE = /(sentry|braze|criteo|google|doubleclick|facebook|amazonaws|gtm|analytics|rgstr|logging\/access|impression|dmp|alog)/i;

async function probe(browser, target) {
  const isMobile = target.name.includes("mobile");
  const context = await browser.newContext({
    userAgent: isMobile
      ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
      : "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    locale: "ko-KR",
    viewport: isMobile ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    isMobile,
    hasTouch: isMobile,
  });
  const page = await context.newPage();

  const hits = [];
  page.on("requestfinished", async (req) => {
    try {
      const url = req.url();
      if (STATIC_EXT.test(url)) return;
      if (NOISE.test(url)) return;
      const type = req.resourceType();
      if (!["xhr", "fetch"].includes(type)) return;
      if (!INTERESTING.test(url)) return;

      const res = await req.response();
      if (!res) return;
      const ct = (res.headers()["content-type"] ?? "").toLowerCase();
      if (!ct.includes("json")) return;

      let bodyPreview = "";
      try {
        const body = await res.text();
        bodyPreview = body.slice(0, 500).replace(/\s+/g, " ");
      } catch {
        bodyPreview = "<binary>";
      }

      hits.push({
        method: req.method(),
        url,
        status: res.status(),
        postData: req.postData()?.slice(0, 400) ?? "",
        bodyPreview,
      });
    } catch {
      /* ignore */
    }
  });

  try {
    console.log(`\n[${target.name}] 로딩: ${target.url}`);
    await page.goto(target.url, { waitUntil: "networkidle", timeout: 45000 }).catch(() => undefined);
    await page.waitForTimeout(2000);
    if (target.interact) await target.interact(page);
    await page.waitForTimeout(2000);
  } catch (err) {
    console.error(`[${target.name}] 오류:`, err.message);
  }

  await context.close();
  return hits;
}

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });
  try {
    for (const t of TARGETS) {
      const hits = await probe(browser, t);
      console.log(`\n====== [${t.name}] 관심 JSON 요청 ${hits.length}개 ======`);
      const unique = new Map();
      for (const h of hits) {
        const key = `${h.method} ${h.url.split("?")[0]}`;
        if (!unique.has(key)) unique.set(key, h);
      }
      for (const h of unique.values()) {
        console.log(`\n${h.method} ${h.status} ${h.url}`);
        if (h.postData) console.log(`  POST: ${h.postData}`);
        console.log(`  RESP: ${h.bodyPreview}`);
      }
    }
  } finally {
    await browser.close();
  }
})();

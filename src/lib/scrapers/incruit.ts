import type { Browser } from "playwright";
import type { Job } from "../jobs";

export async function scrapeIncruit(browser: Browser): Promise<Job[]> {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    locale: "ko-KR",
    viewport: { width: 1280, height: 900 },
  });

  const page = await context.newPage();

  try {
    await page.goto(
      "https://incruit.com/jobdb_info/searchjob.asp?q=%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C",
      { waitUntil: "domcontentloaded", timeout: 35000 }
    );

    await page.waitForTimeout(2500);

    type RawJob = { title: string; company: string; location: string; href: string };

    const rawJobs = await page.evaluate((): RawJob[] => {
      const results: RawJob[] = [];
      const seen = new Set<string>();

      const SELECTORS = [
        ".c_row",
        ".result_list li",
        "[class*='job_item']",
        "tr.result_row",
        ".recruit_info",
        "[class*='list_recruit'] li",
        ".job_cont li",
      ];

      let items: Element[] = [];
      for (const sel of SELECTORS) {
        items = Array.from(document.querySelectorAll(sel));
        if (items.length) break;
      }

      if (!items.length) {
        items = Array.from(document.querySelectorAll("li, tr")).filter(
          (el) => el.querySelector("a") && (el.textContent?.trim().length ?? 0) > 15
        );
      }

      for (const item of items.slice(0, 60)) {
        const titleEl =
          item.querySelector<HTMLElement>(".job_tit") ??
          item.querySelector<HTMLElement>("[class*='tit']") ??
          item.querySelector<HTMLElement>("[class*='title']") ??
          item.querySelector<HTMLElement>("strong, h3, a");

        const title = titleEl?.textContent?.trim() ?? "";
        if (!title || title.length < 2) continue;

        const link =
          item.querySelector<HTMLAnchorElement>("a[href*='jobdb_info']") ??
          item.querySelector<HTMLAnchorElement>("a[href*='/job/']") ??
          item.querySelector<HTMLAnchorElement>("a");

        const rawHref = link?.href ?? "";
        if (seen.has(rawHref) && rawHref) continue;
        if (rawHref) seen.add(rawHref);

        const href = rawHref.startsWith("http")
          ? rawHref
          : rawHref
          ? `https://incruit.com${rawHref}`
          : "";

        const companyEl =
          item.querySelector<HTMLElement>(".company_name") ??
          item.querySelector<HTMLElement>("[class*='company']") ??
          item.querySelector<HTMLElement>("[class*='corp']");

        const locationEl =
          item.querySelector<HTMLElement>("[class*='loc']") ??
          item.querySelector<HTMLElement>("[class*='area']") ??
          item.querySelector<HTMLElement>("[class*='place']");

        results.push({
          title,
          company: companyEl?.textContent?.trim() ?? "",
          location: locationEl?.textContent?.trim() ?? "",
          href,
        });
      }

      return results;
    });

    return rawJobs.map((j, i) => ({
      id: `incruit_${i}_${j.title}`,
      title: j.title,
      company: j.company,
      location: j.location,
      salary: "",
      salaryMin: 0,
      salaryMax: 0,
      type: "정규직" as const,
      tags: [],
      missingSkills: [],
      description: "",
      url: j.href,
      postedAt: "",
      source: "incruit",
      sources: ["incruit"],
      additionalUrls: [],
    }));
  } catch (err) {
    console.error("[incruit] 오류:", (err as Error).message);
    return [];
  } finally {
    await context.close();
  }
}

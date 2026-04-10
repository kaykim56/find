import type { Browser } from "playwright";
import type { Job } from "../jobs";

export async function scrapeJobplanet(browser: Browser): Promise<Job[]> {
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    locale: "ko-KR",
    viewport: { width: 1280, height: 900 },
  });

  const page = await context.newPage();

  try {
    await page.goto(
      "https://www.jobplanet.co.kr/search/job?query=%ED%94%84%EB%A1%A0%ED%8A%B8%EC%97%94%EB%93%9C",
      { waitUntil: "networkidle", timeout: 35000 }
    );

    await page.waitForTimeout(2500);

    // 팝업 닫기 시도
    const closeBtn = await page.$('[aria-label="닫기"], .modal-close, button.close, [class*="close"]');
    if (closeBtn) await closeBtn.click().catch(() => undefined);

    await page.waitForTimeout(800);

    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollBy(0, 700));
      await page.waitForTimeout(600);
    }

    type RawJob = { title: string; company: string; location: string; href: string; tags: string };

    const rawJobs = await page.evaluate((): RawJob[] => {
      const results: RawJob[] = [];
      const seen = new Set<string>();

      // Job cards are <a href="...job/search?posting_ids[]=..."> anchors.
      // Structure inside each card:
      //   h4                          → job title
      //   em.text-body2.text-gray-800 → company name (second em; first em is bonus badge if present)
      //   span.text-small1.text-gray-500 → experience + skill tags (comma-separated)
      // Location is NOT shown on the card; use tags/experience instead.
      const cards = Array.from(
        document.querySelectorAll<HTMLAnchorElement>('a[href*="posting_ids"]')
      );

      for (const card of cards) {
        const href = card.href ?? "";
        if (!href || seen.has(href)) continue;
        seen.add(href);

        const titleEl = card.querySelector<HTMLElement>("h4");
        const title = titleEl?.textContent?.trim() ?? "";
        if (!title || title.length < 2) continue;

        // Company: the <em> with text-body2 class (not the bonus badge em)
        const companyEl = card.querySelector<HTMLElement>("em.\\text-body2, em[class*='text-body2']");
        // Fallback: find the em that does NOT contain a small number (bonus badge)
        let company = companyEl?.textContent?.trim() ?? "";
        if (!company) {
          const allEms = Array.from(card.querySelectorAll<HTMLElement>("em"));
          const companyEm = allEms.find(
            (em) => em.textContent && em.textContent.trim().length > 2
          );
          company = companyEm?.textContent?.trim() ?? "";
        }

        // Tags/experience: the <span> with text-small1 class
        const tagsEl = card.querySelector<HTMLElement>("span[class*='text-small1']");
        const tags = tagsEl?.textContent?.trim() ?? "";

        results.push({
          title,
          company,
          location: "",   // not available on the search result card
          href,
          tags,
        });
      }

      return results;
    });

    return rawJobs.map((j, i) => ({
      id: `jobplanet_${i}_${j.href}`,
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
      source: "jobplanet",
      sources: ["jobplanet"],
      additionalUrls: [],
    }));
  } catch (err) {
    console.error("[jobplanet] 오류:", (err as Error).message);
    return [];
  } finally {
    await context.close();
  }
}

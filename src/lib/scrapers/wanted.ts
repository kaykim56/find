import type { Job } from "../jobs";

export async function fetchWantedJobs(keyword: string): Promise<Job[]> {
  try {
    const url = `https://www.wanted.co.kr/api/v4/jobs?query=${encodeURIComponent(keyword)}&country=kr&job_sort=job.latest_order&years=-1&locations=all&limit=100`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
        "Referer": "https://www.wanted.co.kr/",
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "ko-KR,ko;q=0.9",
        "wanted-user-country": "KR",
        "wanted-user-language": "ko",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.data || !Array.isArray(json.data)) return [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return json.data.map((item: any) => ({
      id: `wanted_${item.id}`,
      title: item.position ?? "",
      company: item.company?.name ?? "",
      location: item.address?.location ?? item.address?.full_location ?? "미표시",
      salary: item.salary_range ?? "",
      salaryMin: 0,
      salaryMax: 0,
      type: "정규직" as const,
      tags: (item.tags ?? []).map((t: { title: string }) => t.title),
      missingSkills: [],
      description: item.description ?? "",
      url: `https://www.wanted.co.kr/wd/${item.id}`,
      postedAt: item.created_at?.slice(0, 10) ?? "",
      source: "wanted",
      sources: ["wanted"],
      additionalUrls: [],
    }));
  } catch (err) {
    console.error("[wanted] fetch 오류:", (err as Error).message);
    return [];
  }
}

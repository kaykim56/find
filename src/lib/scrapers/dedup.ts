import type { Job } from "../jobs";

function normalize(text: string): string {
  return (text || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[^\w가-힣\s]/g, "");
}

function tokenSimilarity(a: string, b: string): number {
  const tokensA = new Set(normalize(a).split(" ").filter(Boolean));
  const tokensB = new Set(normalize(b).split(" ").filter(Boolean));
  if (!tokensA.size || !tokensB.size) return 0;
  let intersection = 0;
  for (const t of tokensA) if (tokensB.has(t)) intersection++;
  return intersection / Math.max(tokensA.size, tokensB.size);
}

export function deduplicateJobs(jobs: Job[]): Job[] {
  const result: Job[] = [];

  for (const job of jobs) {
    if (!job.title) continue;

    const matchIdx = result.findIndex(
      (existing) =>
        tokenSimilarity(existing.company, job.company) >= 0.8 &&
        tokenSimilarity(existing.title, job.title) >= 0.6
    );

    if (matchIdx >= 0) {
      const existing = result[matchIdx];
      const src = job.source ?? "";
      if (src && !existing.sources?.includes(src)) {
        existing.sources = [...(existing.sources ?? [existing.source ?? ""]), src];
      }
      if (job.url && job.url !== existing.url) {
        existing.additionalUrls = [
          ...(existing.additionalUrls ?? []),
          { source: src, url: job.url },
        ];
      }
    } else {
      result.push({
        ...job,
        sources: [job.source ?? "unknown"],
        additionalUrls: [],
      });
    }
  }

  return result;
}

import type { Job, MatchResult } from "./jobs";

// ── Intent 구조 (LLM이 추출한 검색 의도) ──
export interface SearchIntent {
  keywords: string[];
  companies: string[];
  roles: string[];
  regions: string[];
  salaryMin: number | null;
  experience: string | null;
  extras: string[];
}

// ── 광역권 매핑 (scoreRegion 재사용) ──
const METRO_AREA: Record<string, string[]> = {
  서울: ["경기", "인천"],
  경기: ["서울", "인천"],
  인천: ["서울", "경기"],
  부산: ["울산", "경남", "김해"],
  울산: ["부산", "경남"],
  대구: ["경북"],
  경북: ["대구"],
  대전: ["충남", "세종"],
  세종: ["대전", "충남"],
  충남: ["대전", "세종"],
  광주: ["전남"],
  전남: ["광주"],
};

function regionScore(job: Job, region: string): number {
  if (!region || !job.location) return 0;
  const loc = job.location.toLowerCase();
  const reg = region.toLowerCase();
  if (loc.includes(reg)) return 25;
  const key = reg.replace(/시|도|특별시|광역시/g, "").trim();
  if (key && loc.includes(key)) return 22;
  const neighbors = METRO_AREA[key] ?? [];
  if (neighbors.some((n) => loc.includes(n))) return 12;
  return 0;
}

function salaryScore(job: Job, desiredMin: number): number {
  if (desiredMin <= 0) return 5;
  const jobMax = job.salaryMax;
  if (jobMax <= 0) return 5;
  if (jobMax >= desiredMin) {
    const over = (jobMax - desiredMin) / desiredMin;
    if (over <= 0.5) return 15;
    if (over <= 1.0) return 12;
    return 8;
  }
  const shortfall = (desiredMin - jobMax) / desiredMin;
  if (shortfall <= 0.1) return 10;
  if (shortfall <= 0.25) return 5;
  return 0;
}

function textContainsTerm(text: string, term: string): boolean {
  return term.length >= 2 && text.includes(term.toLowerCase());
}

/**
 * Intent 기반 시맨틱 검색.
 * LLM이 추출한 의도 구조(keywords, companies, roles, regions 등)로
 * 공고 풀 전체를 스코어링한다.
 *
 * 기존 matchJobs와의 차이:
 *  - title/tags 뿐 아니라 company, description도 검색 대상
 *  - 하드필터 없음 — 0점 공고만 제외
 *  - 동의어는 LLM이 이미 확장해서 roles에 넣어줌
 */
export function semanticSearch(
  intent: SearchIntent,
  jobList: Job[],
  limit: number = 30
): MatchResult[] {
  const allTerms = [...intent.keywords, ...intent.roles, ...intent.extras]
    .map((t) => t.toLowerCase())
    .filter((t) => t.length >= 2);
  const companyTerms = intent.companies.map((c) => c.toLowerCase());

  const scored = jobList
    .map((job) => {
      let score = 0;

      // ── 1. 키워드/직무 매칭 (max 35) ──
      // title, company, tags, description 전체에서 검색
      const searchable = [
        job.title,
        job.company,
        ...(job.tags ?? []),
        job.description ?? "",
      ]
        .join(" ")
        .toLowerCase();

      if (allTerms.length > 0) {
        const hits = allTerms.filter((t) => textContainsTerm(searchable, t));
        const ratio = hits.length / allTerms.length;
        // 하나라도 매칭되면 기본 10, 비율에 따라 최대 35
        score += ratio > 0 ? 10 + Math.round(ratio * 25) : 0;
      }

      // ── 2. 회사명 매칭 (max 25) ──
      if (companyTerms.length > 0) {
        const companyText = `${job.company} ${job.title}`.toLowerCase();
        const matched = companyTerms.some((c) => companyText.includes(c));
        if (matched) score += 25;
      }

      // ── 3. 지역 매칭 (max 25) ──
      if (intent.regions.length > 0) {
        const best = Math.max(...intent.regions.map((r) => regionScore(job, r)));
        score += best;
      }

      // ── 4. 급여 매칭 (max 15) ──
      if (intent.salaryMin != null && intent.salaryMin > 0) {
        score += salaryScore(job, intent.salaryMin);
      }

      if (score === 0) return null;

      const salaryJumpPercent =
        intent.salaryMin && intent.salaryMin > 0 && job.salaryMax > 0
          ? Math.round(
              ((job.salaryMax - intent.salaryMin) / intent.salaryMin) * 100
            )
          : 0;

      return { job, score: Math.min(100, Math.round(score)), salaryJumpPercent };
    })
    .filter((r): r is MatchResult => r !== null);

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * 결과 데이터에서 자동 생성하는 코멘터리 + 추천 칩.
 * LLM 호출 없이 결과 패턴을 분석해 빠르게 생성.
 */
export function generateCommentary(
  results: MatchResult[],
  intent: SearchIntent
): { followup: string; chips: { label: string; value: string }[] } {
  const total = results.length;

  if (total === 0) {
    return {
      followup: "조건에 맞는 공고를 찾지 못했어요. 키워드를 바꿔보시겠어요?",
      chips: [
        { label: "조건 넓히기", value: "조건을 좀 넓혀서 다시 찾아줘" },
      ],
    };
  }

  const chips: { label: string; value: string }[] = [];
  let followup = "";

  // 경력 분석
  const freshCount = results.filter((r) =>
    r.job.tags.some((t) => /신입/.test(t))
  ).length;
  const expCount = results.filter((r) =>
    r.job.tags.some((t) => /경력\d|경력\s*\d/.test(t))
  ).length;

  // 회사 다양성
  const companies = new Set(results.map((r) => r.job.company));

  // ── followup: 결과 인사이트 (1개) ──
  if (freshCount > total * 0.6 && total >= 5) {
    followup = `${total}개 중 ${freshCount}개가 신입 대상이에요.`;
  } else if (expCount > total * 0.6 && total >= 5) {
    followup = `대부분 경력직 공고예요.`;
  } else if (companies.size <= 3 && total >= 5) {
    followup = `${companies.size}개 회사에서 ${total}개 공고가 나왔어요.`;
  } else {
    followup = `${total}개 공고를 찾았어요.`;
  }

  // ── chips: 대화 유도형 질문 (유저의 상황을 더 파악하기 위한 질문) ──
  // 빠진 정보를 기반으로 자연스러운 대화를 유도한다.

  if (!intent.experience) {
    chips.push({
      label: "경력은 어느 정도이세요?",
      value: "경력은 어느 정도이세요?",
    });
  }

  if (intent.regions.length === 0) {
    chips.push({
      label: "근무 희망 지역이 있으세요?",
      value: "근무 희망 지역이 있으세요?",
    });
  }

  if (!intent.salaryMin) {
    chips.push({
      label: "희망 연봉이 있으시면 알려주세요",
      value: "희망 연봉이 있으시면 알려주세요",
    });
  }

  if (intent.roles.length > 0 && intent.companies.length === 0) {
    chips.push({
      label: "관심 있는 회사가 있으세요?",
      value: "관심 있는 회사가 있으세요?",
    });
  }

  if (total >= 15) {
    chips.push({
      label: "어떤 분위기의 회사를 선호하세요?",
      value: "어떤 분위기의 회사를 선호하세요?",
    });
  }

  // 최대 3개
  return { followup, chips: chips.slice(0, 3) };
}

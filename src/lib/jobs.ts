export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  salary: string;
  salaryMin: number;
  salaryMax: number;
  type: "정규직" | "계약직" | "알바" | "파트타임";
  tags: string[];
  missingSkills: string[];
  description: string;
  url: string;
  postedAt: string;
  // 스크래핑 메타
  source?: string;
  sources?: string[];
  additionalUrls?: { source: string; url: string }[];
}

export const MOCK_JOBS: Job[] = [
  {
    id: "1",
    title: "프론트엔드 개발자",
    company: "네이버",
    location: "성남시 분당구",
    salary: "5,000~7,000만원",
    salaryMin: 5000,
    salaryMax: 7000,
    type: "정규직",
    tags: ["React", "TypeScript", "Next.js"],
    missingSkills: ["GraphQL", "테스트 자동화"],
    description: "네이버 쇼핑 프론트엔드 개발팀에서 React 기반 웹 서비스를 개발합니다.",
    url: "#",
    postedAt: "2026-04-01",
  },
  {
    id: "2",
    title: "백엔드 엔지니어",
    company: "카카오",
    location: "성남시 판교",
    salary: "5,500~8,000만원",
    salaryMin: 5500,
    salaryMax: 8000,
    type: "정규직",
    tags: ["Java", "Spring Boot", "AWS"],
    missingSkills: ["Kubernetes", "MSA 설계"],
    description: "카카오톡 메시징 플랫폼의 백엔드 시스템을 설계하고 운영합니다.",
    url: "#",
    postedAt: "2026-04-02",
  },
  {
    id: "3",
    title: "데이터 분석가",
    company: "쿠팡",
    location: "서울시 송파구",
    salary: "4,500~6,500만원",
    salaryMin: 4500,
    salaryMax: 6500,
    type: "정규직",
    tags: ["Python", "SQL", "Tableau"],
    missingSkills: ["Spark", "Airflow"],
    description: "이커머스 데이터 분석을 통해 비즈니스 인사이트를 도출합니다.",
    url: "#",
    postedAt: "2026-04-03",
  },
  {
    id: "4",
    title: "카페 바리스타",
    company: "스타벅스 판교점",
    location: "성남시 판교",
    salary: "시급 12,000원",
    salaryMin: 1200,
    salaryMax: 1500,
    type: "알바",
    tags: ["서비스", "음료제조", "위생관리"],
    missingSkills: [],
    description: "음료 제조 및 매장 운영 보조 업무를 수행합니다.",
    url: "#",
    postedAt: "2026-04-04",
  },
  {
    id: "5",
    title: "물류 센터 피킹",
    company: "CJ대한통운",
    location: "인천시 서구",
    salary: "시급 13,500원",
    salaryMin: 1350,
    salaryMax: 1600,
    type: "알바",
    tags: ["물류", "체력", "야간근무가능"],
    missingSkills: [],
    description: "물류센터에서 상품 피킹 및 포장 업무를 담당합니다.",
    url: "#",
    postedAt: "2026-04-03",
  },
  {
    id: "6",
    title: "편의점 야간 알바",
    company: "GS25 강남역점",
    location: "서울시 강남구",
    salary: "시급 14,000원",
    salaryMin: 1400,
    salaryMax: 1700,
    type: "알바",
    tags: ["서비스", "재고관리", "야간근무"],
    missingSkills: [],
    description: "야간 시간대 편의점 운영 및 고객 응대 업무입니다.",
    url: "#",
    postedAt: "2026-04-05",
  },
  {
    id: "7",
    title: "시니어 경영지원 매니저",
    company: "LG전자",
    location: "서울시 영등포구",
    salary: "4,000~5,000만원",
    salaryMin: 4000,
    salaryMax: 5000,
    type: "정규직",
    tags: ["경영지원", "인사", "총무"],
    missingSkills: ["SAP ERP"],
    description: "경영지원팀에서 인사/총무/복리후생 업무를 총괄합니다.",
    url: "#",
    postedAt: "2026-04-01",
  },
  {
    id: "8",
    title: "아파트 경비원",
    company: "래미안 아파트 관리소",
    location: "서울시 서초구",
    salary: "월 250만원",
    salaryMin: 2500,
    salaryMax: 3000,
    type: "정규직",
    tags: ["경비", "시설관리", "주간근무"],
    missingSkills: [],
    description: "아파트 단지 내 출입 관리 및 시설 순찰 업무입니다.",
    url: "#",
    postedAt: "2026-04-02",
  },
  {
    id: "9",
    title: "UI/UX 디자이너",
    company: "토스",
    location: "서울시 강남구",
    salary: "5,000~7,500만원",
    salaryMin: 5000,
    salaryMax: 7500,
    type: "정규직",
    tags: ["Figma", "프로토타이핑", "사용자조사"],
    missingSkills: ["모션 디자인", "Design System"],
    description: "금융 서비스의 사용자 경험을 설계하고 개선합니다.",
    url: "#",
    postedAt: "2026-04-04",
  },
  {
    id: "10",
    title: "마케팅 매니저",
    company: "배달의민족",
    location: "서울시 송파구",
    salary: "4,500~6,000만원",
    salaryMin: 4500,
    salaryMax: 6000,
    type: "정규직",
    tags: ["디지털마케팅", "퍼포먼스마케팅", "데이터분석"],
    missingSkills: ["Google Ads 인증", "Meta 광고 최적화"],
    description: "배민 서비스의 디지털 마케팅 전략을 수립하고 실행합니다.",
    url: "#",
    postedAt: "2026-04-05",
  },
  {
    id: "11",
    title: "풀스택 개발자",
    company: "당근마켓",
    location: "서울시 서초구",
    salary: "6,000~9,000만원",
    salaryMin: 6000,
    salaryMax: 9000,
    type: "정규직",
    tags: ["React", "Node.js", "PostgreSQL"],
    missingSkills: ["Redis", "ElasticSearch"],
    description: "지역 기반 중고거래 플랫폼의 풀스택 개발을 담당합니다.",
    url: "#",
    postedAt: "2026-04-03",
  },
  {
    id: "12",
    title: "요양보호사",
    company: "행복한 요양원",
    location: "서울시 노원구",
    salary: "월 280만원",
    salaryMin: 2800,
    salaryMax: 3200,
    type: "정규직",
    tags: ["요양보호", "간호보조", "주간근무"],
    missingSkills: [],
    description: "어르신 돌봄 및 일상생활 보조 서비스를 제공합니다.",
    url: "#",
    postedAt: "2026-04-04",
  },
];

export interface MatchResult {
  job: Job;
  score: number;
  salaryJumpPercent: number;
}

// ── 직무 동의어 사전 ────────────────────────────────────
// 유저가 입력한 키워드와 실제 공고 태그/제목에 쓰이는 표현 연결
const ROLE_SYNONYMS: Record<string, string[]> = {
  "프론트엔드": ["프론트엔드", "프론트", "frontend", "front-end", "fe", "react", "vue", "next.js", "웹 개발", "웹개발"],
  "백엔드": ["백엔드", "backend", "back-end", "be", "서버", "spring", "node", "java 개발", "python 개발"],
  "풀스택": ["풀스택", "fullstack", "full-stack"],
  "데이터분석": ["데이터분석", "데이터 분석", "데이터 분석가", "data analyst", "analytics"],
  "데이터엔지니어": ["데이터엔지니어", "data engineer", "etl"],
  "마케팅": ["마케팅", "마케터", "marketing"],
  "퍼포먼스마케팅": ["퍼포먼스마케팅", "퍼포먼스 마케팅", "퍼포먼스 마케터", "performance marketing"],
  "콘텐츠마케팅": ["콘텐츠마케팅", "콘텐츠 마케팅", "콘텐츠 마케터", "content marketing"],
  "마케팅기획": ["마케팅기획", "마케팅 기획", "브랜드 마케팅"],
  "광고영업": ["광고영업", "광고 영업", "ad sales"],
  "영업": ["영업", "sales", "세일즈"],
  "영업관리": ["영업관리", "영업 관리", "sales manager"],
  "서비스기획": ["서비스기획", "서비스 기획", "pm", "product manager", "프로덕트 매니저"],
  "ux디자인": ["ux", "ui", "ux디자인", "ux 디자이너", "ui 디자이너", "제품 디자이너"],
  "디자인": ["디자인", "디자이너", "designer"],
  "총무": ["총무", "ga", "general affairs"],
  "기획": ["기획", "planner"],
};

/** role 키워드를 정규화하고 동의어로 확장. */
function expandRole(role: string): string[] {
  const lower = role.toLowerCase().trim();
  const terms = new Set<string>([lower]);
  // 키 매칭
  for (const [key, syns] of Object.entries(ROLE_SYNONYMS)) {
    if (lower.includes(key) || syns.some((s) => lower.includes(s))) {
      terms.add(key);
      syns.forEach((s) => terms.add(s));
    }
  }
  return Array.from(terms);
}

/** 문자열이 role 관련 용어 중 하나를 포함하는지 */
function matchesAnyTerm(text: string, terms: string[]): boolean {
  const lower = text.toLowerCase();
  return terms.some((t) => t.length >= 2 && lower.includes(t));
}

/** 직무 매칭 점수: 제목/태그 기반, 최대 45점 */
function scoreRole(job: Job, terms: string[]): number {
  const titleMatch = matchesAnyTerm(job.title, terms);
  const tagMatch = job.tags.some((tag) => matchesAnyTerm(tag, terms));
  if (titleMatch && tagMatch) return 45;
  if (titleMatch) return 40;
  if (tagMatch) return 32;
  return 0;
}

/**
 * 광역권 근거리 매핑.
 * "서울" 검색 시 경기/인천 공고도 중간 점수로 허용해 "수도권 감각"을 반영.
 * 키는 정규화(시/도/특별시/광역시 제거)된 지역명.
 */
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

/**
 * 지역 매칭 점수: 최대 40점. 3단계 — 정확/광역권/불일치.
 * 불일치(0점)는 matchJobs에서 하드필터로 제외된다.
 */
function scoreRegion(job: Job, region: string): number {
  if (!region || !job.location) return 0;
  const loc = job.location.toLowerCase();
  const reg = region.toLowerCase();
  // 정확 일치 (예: "서울" → "서울 강남구")
  if (loc.includes(reg)) return 40;
  // 광역 정규화 (예: "서울특별시" → "서울")
  const regionKey = reg.replace(/시|도|특별시|광역시/g, "").trim();
  if (regionKey && loc.includes(regionKey)) return 35;
  // 광역권 근거리 (예: "서울" 검색 → "성남시 분당구 판교")
  const neighbors = METRO_AREA[regionKey] ?? [];
  if (neighbors.some((n) => loc.includes(n))) return 20;
  return 0;
}

/**
 * 급여 매칭 점수: 최대 15점 (비대칭).
 * - 공고 급여가 희망 이상이면 만점에 가까움 (유저는 "이상"을 원함)
 * - 공고 급여가 희망 미만이면 부족 정도에 따라 감점
 * - 급여 정보 없음(0)은 중립 처리 (5점)
 *
 * 공고의 max가 유저 기대를 만족하는지가 핵심이므로 salaryMax 기준.
 */
function scoreSalary(job: Job, desiredSalary: number): number {
  if (desiredSalary <= 0) return 5;
  const jobMax = job.salaryMax;
  if (jobMax <= 0) return 5; // 정보 없음 → 중립

  if (jobMax >= desiredSalary) {
    // 희망 이상 — 만점 기본, 너무 과하면 약간 감점
    const over = (jobMax - desiredSalary) / desiredSalary;
    if (over <= 0.5) return 15;  // 100~150%
    if (over <= 1.0) return 13;  // 150~200%
    return 10;                    // 200% 이상
  } else {
    // 희망 미만 — 부족할수록 감점
    const shortfall = (desiredSalary - jobMax) / desiredSalary;
    if (shortfall <= 0.05) return 12; // 5% 미만 부족
    if (shortfall <= 0.1) return 8;   // 10% 미만
    if (shortfall <= 0.2) return 4;   // 20% 미만
    return 0;                          // 크게 부족
  }
}

export function matchJobs(
  role: string,
  desiredSalary: number,
  region: string,
  jobList: Job[] = MOCK_JOBS
): MatchResult[] {
  const roleTerms = expandRole(role);

  const scored = jobList
    .map((job) => {
      const roleScore = scoreRole(job, roleTerms);
      // Hard filter: 직무 매칭이 전혀 안 되면 결과에서 제외
      if (roleScore === 0) return null;

      const regionScore = scoreRegion(job, region);
      // Hard filter: 지역이 입력됐는데 정확/광역권 모두 안 맞으면 제외
      if (region && regionScore === 0) return null;

      const salaryScore = scoreSalary(job, desiredSalary);

      const score = roleScore + regionScore + salaryScore;

      const salaryJumpPercent =
        desiredSalary > 0 && job.salaryMax > 0
          ? Math.round(((job.salaryMax - desiredSalary) / desiredSalary) * 100)
          : 0;

      return { job, score: Math.round(score), salaryJumpPercent };
    })
    .filter((r): r is MatchResult => r !== null);

  return scored.sort((a, b) => b.score - a.score).slice(0, 10);
}

// ── 경력 대역 파싱 ──────────────────────────────────────
// 공고 태그/타이틀에서 요구 연차를 추출한다. 연차별 연봉 표시와
// 유사 공고 필터링에 공통으로 쓰인다.

export interface ExperienceBand {
  minYears: number;
  maxYears: number; // 상한 없음은 Number.POSITIVE_INFINITY
  kind: "fresh" | "any" | "range" | "open";
  label: string;    // UI 표시용 원문 또는 정규화 라벨
}

/**
 * 공고 텍스트에서 경력 대역을 추출.
 * - "신입" → {0, 1, "fresh"}
 * - "경력무관" / "무관" / "신입/경력" → {0, ∞, "any"}
 * - "경력 N~M년" / "N~M년" → {N, M, "range"}
 * - "경력 N년 이상" / "N년↑" / "N년차" → {N, ∞, "open"}
 * 매칭 안 되면 null (데이터 없음).
 */
export function extractExperienceBand(
  tags: string[],
  title?: string
): ExperienceBand | null {
  const text = [...(tags ?? []), title ?? ""].join(" ");
  if (!text.trim()) return null;

  // 신입+경력 동시 명시 → any
  if (/신입\s*[·,\/]\s*경력|경력\s*[·,\/]\s*신입/.test(text)) {
    return { minYears: 0, maxYears: Infinity, kind: "any", label: "신입·경력" };
  }
  // 경력무관
  if (/경력\s*무관|경력무관/.test(text)) {
    return { minYears: 0, maxYears: Infinity, kind: "any", label: "경력무관" };
  }
  // N~M년
  const range = text.match(/(\d+)\s*[~\-]\s*(\d+)\s*년/);
  if (range) {
    const min = parseInt(range[1], 10);
    const max = parseInt(range[2], 10);
    return { minYears: min, maxYears: max, kind: "range", label: `${min}~${max}년` };
  }
  // N년 이상 / N년↑ / N년+
  const open = text.match(/(\d+)\s*년\s*(?:이상|↑|\+)/);
  if (open) {
    const min = parseInt(open[1], 10);
    return { minYears: min, maxYears: Infinity, kind: "open", label: `${min}년 이상` };
  }
  // 경력 N년 / N년차
  const single = text.match(/(?:경력\s*)?(\d+)\s*년\s*차?/);
  if (single && /경력|년차/.test(text)) {
    const min = parseInt(single[1], 10);
    return { minYears: min, maxYears: Infinity, kind: "open", label: `${min}년차 이상` };
  }
  // 단순 "신입"
  if (/신입/.test(text) && !/경력/.test(text)) {
    return { minYears: 0, maxYears: 1, kind: "fresh", label: "신입" };
  }
  return null;
}

/** 두 경력 대역이 겹치는지 검사 (둘 중 하나가 null이면 true — 모를 때는 포함). */
export function overlapBands(
  a: ExperienceBand | null,
  b: ExperienceBand | null
): boolean {
  if (!a || !b) return true;
  return a.minYears <= b.maxYears && b.minYears <= a.maxYears;
}

// ── 유사 공고 검색 & 연봉 분포 ──────────────────────────
//
// 목적: 특정 공고와 같은 직무·지역의 다른 공고들의 연봉 분포를 집계해
// "이 공고가 시장 대비 어느 수준인지" 객관적으로 보여주기 위한 유틸.
// LLM 추정이 아니라 실제 스크랩된 공고 데이터 기반.

/** 유사 공고 필터 메타 (UI에 어떤 축이 적용됐는지 노출용). */
export interface SimilarJobsFilterMeta {
  employmentTypeMatched: boolean; // 고용형태 필터가 실제 적용됐는가
  bandMatched: boolean;            // 경력 대역 overlap 필터가 적용됐는가
  tagOverlapRequired: boolean;     // 태그 교집합 필터가 적용됐는가
}

/**
 * 같은 직무 + 같은 지역에 속하는 공고들을 다축으로 필터링.
 *
 * 적용 필터 (위→아래 순, 조건 만족 시에만 활성):
 *  1) role: 직무 동의어 매칭 (필수)
 *  2) region: 지역/광역권 매칭 (region 있을 때만)
 *  3) employment type: 기준 공고와 고용형태 동일 (정규직/알바/계약직 섞지 않음)
 *  4) experience band: 기준 공고와 요구 연차 구간이 겹치는 공고만
 *  5) tag overlap: 기준 공고의 도메인 태그가 2개 이상이면 1개 이상 겹쳐야 함
 *     → "영업" 매칭에서 보험영업 vs IT영업 섞이는 문제 완화
 */
export function findSimilarJobs(
  targetJob: Job,
  role: string,
  region: string,
  jobList: Job[]
): { jobs: Job[]; meta: SimilarJobsFilterMeta } {
  const roleTerms = expandRole(role);
  const targetBand = extractExperienceBand(targetJob.tags, targetJob.title);
  const targetType = targetJob.type;

  // 도메인 태그 후보: 경력/학력/고용형태 관련 토큰 제외
  const NOISE_TAG = /^(경력|신입|무관|정규직|계약직|알바|파트타임|대졸|초대졸|학력무관|년|년차)/;
  const targetTagSet = new Set(
    (targetJob.tags ?? [])
      .map((t) => t.toLowerCase().trim())
      .filter((t) => t.length >= 2 && !NOISE_TAG.test(t) && !/\d+년/.test(t))
  );

  const employmentTypeMatched = !!targetType;
  const bandMatched = !!targetBand;
  const tagOverlapRequired = targetTagSet.size >= 2;

  const jobs = jobList.filter((j) => {
    if (j.id === targetJob.id) return false;
    if (scoreRole(j, roleTerms) === 0) return false;
    if (region && scoreRegion(j, region) === 0) return false;

    // (3) 고용형태 일치 — 정규직 vs 알바는 연봉 단위 자체가 달라 섞이면 안 됨
    if (employmentTypeMatched && j.type && j.type !== targetType) return false;

    // (4) 경력 대역 overlap
    if (bandMatched) {
      const candBand = extractExperienceBand(j.tags, j.title);
      if (!overlapBands(targetBand, candBand)) return false;
    }

    // (5) 태그 교집합 — 같은 "영업"이어도 업종 태그가 전혀 다르면 제외
    if (tagOverlapRequired) {
      const hasOverlap = (j.tags ?? []).some((t) =>
        targetTagSet.has(t.toLowerCase().trim())
      );
      if (!hasOverlap) return false;
    }

    return true;
  });

  return {
    jobs,
    meta: { employmentTypeMatched, bandMatched, tagOverlapRequired },
  };
}

export interface SalaryDistribution {
  count: number;   // 연봉 정보가 있는 샘플 수
  min: number;
  p25: number;
  median: number;
  p75: number;
  max: number;
  mean: number;
}

/**
 * 합리적 연봉 범위 (만원 단위).
 * - 하한 1,500: 월급(200~300만원) 값이 salaryMin/Max에 그대로 저장된 케이스 제외
 * - 상한 20,000 (2억): 성과급·임원직 등 이상치 제외
 * 이 범위를 벗어난 값은 집계에서 제외한다.
 */
const SALARY_VALID_MIN = 1500;
const SALARY_VALID_MAX = 20000;

/**
 * 반복적 Ratio 기반 이상치 제거.
 *
 * Bimodal 분포(예: 일반 총무 3,000만원대 + 보험영업총무 1억+)에서 극값을 자른다.
 * MAD/IQR 모두 bimodal에 취약하므로, 중간값 대비 배수 범위로 자르는 단순 방법이
 * 연봉 데이터에는 더 안정적이다.
 *
 * 절차:
 *  1) 현재 중간값 M 계산
 *  2) [M * 0.4, M * 2.5] 범위 밖 값 제거
 *  3) 최대 2회 반복 (제거로 인해 M이 이동하면 재계산)
 */
function ratioFilter(values: number[]): number[] {
  if (values.length < 6) return values;
  let filtered = [...values];
  for (let pass = 0; pass < 2; pass++) {
    const sorted = [...filtered].sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    if (median <= 0) return filtered;
    const next = filtered.filter((v) => v >= median * 0.4 && v <= median * 2.5);
    if (next.length === filtered.length) break; // 안정 상태
    if (next.length < 4) return filtered;        // 과도 제거 방지
    filtered = next;
  }
  return filtered;
}

/** 공고 리스트에서 유효한 대표 연봉값들만 추출 (이상치 2단계 제거). */
export function extractValidSalaries(jobs: Job[]): number[] {
  const rawValues: number[] = [];
  for (const j of jobs) {
    const v = getJobRepresentativeSalary(j);
    if (v == null) continue;
    if (v < SALARY_VALID_MIN || v > SALARY_VALID_MAX) continue;
    rawValues.push(v);
  }
  return ratioFilter(rawValues);
}

/**
 * 공고 리스트에서 대표 연봉값(만원 단위)을 추출해 분포를 계산한다.
 * 대표값: range는 중간값, single/ceiling/floor는 해당 값 사용.
 * 월급 오인 값(<1,500만원), 성과급 이상치(>2억) 제거.
 */
export function computeSalaryDistribution(jobs: Job[]): SalaryDistribution | null {
  const values = extractValidSalaries(jobs);
  if (values.length === 0) return null;
  values.sort((a, b) => a - b);
  const n = values.length;
  // 선형 보간 없이 단순 index — 샘플 사이즈 작을 때 정확도보다 안정성 우선
  const pct = (p: number) => values[Math.min(n - 1, Math.floor((n * p) / 100))];
  return {
    count: n,
    min: Math.round(values[0]),
    p25: Math.round(pct(25)),
    median: Math.round(pct(50)),
    p75: Math.round(pct(75)),
    max: Math.round(values[n - 1]),
    mean: Math.round(values.reduce((a, b) => a + b, 0) / n),
  };
}

/** 공고 하나의 대표 연봉값(만원). 분포 상 percentile 계산용. */
export function getJobRepresentativeSalary(job: Job): number | null {
  const hasMin = job.salaryMin > 0;
  const hasMax = job.salaryMax > 0;
  if (hasMin && hasMax) return (job.salaryMin + job.salaryMax) / 2;
  if (hasMax) return job.salaryMax;
  if (hasMin) return job.salaryMin;
  return null;
}

// ── 경력 구간별 연봉 밴드 ──────────────────────────────────

/** 경력 구간을 고정 버킷으로 정규화. */
const EXPERIENCE_BUCKETS = [
  { label: "신입", min: 0, max: 1 },
  { label: "1~3년", min: 1, max: 3 },
  { label: "3~5년", min: 3, max: 5 },
  { label: "5~10년", min: 5, max: 10 },
  { label: "10년+", min: 10, max: Infinity },
] as const;

export interface ExperienceSalaryBand {
  label: string;
  minYears: number;
  maxYears: number;
  sampleSize: number;
  median: number;
  p25: number;
  p75: number;
}

/**
 * 같은 role+region 공고를 경력 구간별로 그룹핑해 연봉 분포를 계산.
 * experience band 필터를 무시하고 전체를 모아야 하므로
 * findSimilarJobs와 별도 호출.
 */
export function groupSalaryByExperience(
  targetJob: Job,
  role: string,
  region: string,
  jobList: Job[]
): ExperienceSalaryBand[] {
  const roleTerms = expandRole(role);
  const targetType = targetJob.type;

  // role+region+고용형태만 필터 (experience band 필터 제거)
  const pool = jobList.filter((j) => {
    if (j.id === targetJob.id) return false;
    if (scoreRole(j, roleTerms) === 0) return false;
    if (region && scoreRegion(j, region) === 0) return false;
    if (targetType && j.type && j.type !== targetType) return false;
    return true;
  });

  // 각 공고를 버킷에 할당 (하나의 공고가 여러 버킷에 걸칠 수 있음)
  const bucketJobs: Map<string, number[]> = new Map();
  for (const bucket of EXPERIENCE_BUCKETS) {
    bucketJobs.set(bucket.label, []);
  }

  for (const j of pool) {
    const salary = getJobRepresentativeSalary(j);
    if (salary == null || salary < SALARY_VALID_MIN || salary > SALARY_VALID_MAX) continue;

    const band = extractExperienceBand(j.tags, j.title);
    if (!band) continue;
    // "경력무관"/"any" 공고는 모든 버킷에 걸려 노이즈를 만들므로 제외
    if (band.kind === "any") continue;

    // maxYears가 비현실적으로 큰 경우 (예: 3~100년) → open-ended로 취급
    const effectiveMax = band.maxYears >= 30 ? Infinity : band.maxYears;

    for (const bucket of EXPERIENCE_BUCKETS) {
      // 공고의 경력 범위와 버킷이 겹치면 할당
      if (band.minYears <= bucket.max && effectiveMax >= bucket.min) {
        bucketJobs.get(bucket.label)!.push(salary);
      }
    }
  }

  const raw: ExperienceSalaryBand[] = [];
  for (const bucket of EXPERIENCE_BUCKETS) {
    const values = ratioFilter(bucketJobs.get(bucket.label)!);
    if (values.length < 2) continue;
    values.sort((a, b) => a - b);
    const n = values.length;
    const pct = (p: number) => values[Math.min(n - 1, Math.floor((n * p) / 100))];
    raw.push({
      label: bucket.label,
      minYears: bucket.min,
      maxYears: bucket.max,
      sampleSize: n,
      median: Math.round(pct(50)),
      p25: Math.round(pct(25)),
      p75: Math.round(pct(75)),
    });
  }

  // 교차 검증: 전체 밴드 median 중간값을 기준으로 3배 이상 벗어난 밴드 제거
  // (예: 신입이 1억대 — 데이터 오류)
  if (raw.length >= 2) {
    const medians = raw.map((b) => b.median).sort((a, b) => a - b);
    const globalMedian = medians[Math.floor(medians.length / 2)];
    return raw.filter((b) => b.median <= globalMedian * 2.5 && b.median >= globalMedian * 0.3);
  }
  return raw;
}

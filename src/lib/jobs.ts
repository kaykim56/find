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

export function matchJobs(
  role: string,
  desiredSalary: number,
  region: string,
  jobList: Job[] = MOCK_JOBS
): MatchResult[] {
  const roleLower = role.toLowerCase();
  const regionLower = region.toLowerCase();

  const scored = jobList.map((job) => {
    let score = 0;

    // 직무 매칭 (40점)
    const titleMatch =
      job.title.toLowerCase().includes(roleLower) ||
      job.tags.some((t) => t.toLowerCase().includes(roleLower));
    if (titleMatch) score += 40;
    else {
      // 부분 매칭
      const chars = roleLower.split("");
      const partial = chars.filter((c) =>
        job.title.toLowerCase().includes(c)
      ).length;
      score += Math.min(20, (partial / chars.length) * 20);
    }

    // 지역 매칭 (30점)
    if (job.location.toLowerCase().includes(regionLower)) score += 30;
    else if (
      regionLower.includes("서울") &&
      job.location.includes("서울")
    )
      score += 20;

    // 급여 매칭 (30점)
    const midSalary = (job.salaryMin + job.salaryMax) / 2;
    const salaryDiff = Math.abs(midSalary - desiredSalary);
    const salaryScore = Math.max(0, 30 - (salaryDiff / desiredSalary) * 30);
    score += salaryScore;

    // 연봉 점프 가능성
    const salaryJumpPercent =
      desiredSalary > 0
        ? Math.round(((job.salaryMax - desiredSalary) / desiredSalary) * 100)
        : 0;

    return { job, score: Math.round(score), salaryJumpPercent };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, 10);
}

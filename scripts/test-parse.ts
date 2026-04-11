// parseQuery 파싱 테스트
// SearchForm 내부 함수 복제 (같은 로직)
const REGIONS = [
  "서울", "인천", "수원", "판교", "분당", "강남", "송파", "서초",
  "부산", "대구", "대전", "광주", "성남", "용인", "고양",
];

function parseQuery(query: string): { role: string; salary: string; region: string } {
  let salary = "3000";

  const thousandMatch = query.match(/(\d+)\s*천\s*만?\s*원?/);
  if (thousandMatch) {
    salary = String(Number(thousandMatch[1]) * 1000);
  } else {
    const eokMatch = query.match(/(\d+(?:\.\d+)?)\s*억/);
    if (eokMatch) {
      salary = String(Math.round(Number(eokMatch[1]) * 10000));
    } else {
      const commaMatch = query.match(/(\d+),(\d{3})\s*만?\s*원?/);
      if (commaMatch) {
        salary = commaMatch[1] + commaMatch[2];
      } else {
        const directMatch = query.match(/(?<!년\s*)(\d{3,5})\s*만?\s*원?/);
        if (directMatch) salary = directMatch[1];
      }
    }
  }

  const region = REGIONS.find((r) => query.includes(r)) ?? "서울";

  const role = query
    .replace(/\d+\s*천\s*만?\s*원?/g, "")
    .replace(/\d+(?:\.\d+)?\s*억/g, "")
    .replace(/\d+,\d{3}\s*만?\s*원?/g, "")
    .replace(/\d{3,5}\s*만?\s*원?/g, "")
    .replace(/\d+\s*년\s*차?/g, "")
    .replace(region, "")
    .replace(/\s*(연봉|이상|이하|정도|쯤)\s*/g, " ")
    .replace(/[·•,\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim() || query.trim();

  return { role, salary, region };
}

const cases = [
  "광고영업 연봉 5천만원 5년차",
  "프론트엔드 5000만원 서울",
  "마케팅 경력 2년 연봉 4000만원 이상",
  "데이터 분석가 연봉 5000 판교",
  "백엔드 연봉 1억 서울",
  "회계 경력직 강남 6000",
  "디자이너 리모트 가능",
  "서울 카페 알바 주말",
  "프론트엔드 5,000만원",
];

cases.forEach(q => {
  const r = parseQuery(q);
  console.log(`입력: "${q}"`);
  console.log(`  → role: "${r.role}" | salary: ${r.salary} | region: ${r.region}`);
});

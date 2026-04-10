/**
 * 이력서 변환기 CLI 검증 스크립트
 * 사용법: node scripts/test-convert.mjs [사이트ID]
 *
 * 사이트ID 목록: saramin | jobkorea | wanted | incruit | jumpit | remember
 * 생략하면 전체 6개 플랫폼 순차 변환
 *
 * 예시:
 *   node scripts/test-convert.mjs               # 전체 검증
 *   node scripts/test-convert.mjs wanted        # 원티드만
 *   node scripts/test-convert.mjs saramin wanted # 사람인 + 원티드
 */

const BASE_URL = "http://localhost:3000";

const ALL_SITES = ["saramin", "jobkorea", "wanted", "incruit", "jumpit", "remember"];

const SAMPLE_RESUME = `이름: 김지훈
생년월일: 1995.03.12
연락처: 010-1234-5678
이메일: jihun.kim@email.com
주소: 서울시 마포구 합정동

학력
- 연세대학교 컴퓨터과학과 학사 (2014.03 ~ 2018.02) 졸업 / 학점 3.8/4.5

경력
- 카카오 (2018.03 ~ 2022.06) / 프론트엔드 개발자 / 카카오톡 웹 클라이언트팀
  - React 기반 카카오톡 PC 웹 뷰 개발 및 유지보수
  - 메시지 렌더링 성능 35% 개선 (가상 스크롤 도입)
  - TypeScript 마이그레이션 리드 (JS → TS, 3개월 내 완료)

- 토스 (2022.07 ~ 현재) / 시니어 프론트엔드 엔지니어 / 송금 서비스팀
  - 토스 송금 플로우 리디자인 — 전환율 18% 향상
  - React Native 이식으로 iOS/Android 동시 출시
  - 팀 내 코드 리뷰 문화 도입 및 FE 길드 운영

기술스택: React, TypeScript, Next.js, React Native, GraphQL, Recoil, Tailwind CSS, Node.js, AWS (S3, CloudFront), Figma

자격증: 정보처리기사 (2018.08, 한국산업인력공단)

어학: OPIC IH (2021.05)

GitHub: github.com/jihunkim-dev

자기소개:
저는 5년 이상 대형 서비스의 프론트엔드를 개발해온 엔지니어입니다. 카카오에서 수천만 유저가 사용하는 메시지 서비스를 운영하며 대규모 트래픽 환경에서 성능 최적화 경험을 쌓았고, 토스에서는 금융 UX의 정밀한 사용자 경험 설계에 집중하고 있습니다.`;

// ── helpers ──────────────────────────────────────────────

const RESET  = "\x1b[0m";
const BOLD   = "\x1b[1m";
const DIM    = "\x1b[2m";
const GREEN  = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED    = "\x1b[31m";
const CYAN   = "\x1b[36m";
const GRAY   = "\x1b[90m";

function header(text) {
  const line = "─".repeat(60);
  console.log(`\n${BOLD}${CYAN}${line}${RESET}`);
  console.log(`${BOLD}${CYAN}  ${text}${RESET}`);
  console.log(`${BOLD}${CYAN}${line}${RESET}\n`);
}

function sectionTitle(text) {
  console.log(`\n${BOLD}${YELLOW}▸ ${text}${RESET}`);
}

function field(name, value, maxLength) {
  if (!value || value === "정보 없음") {
    console.log(`  ${GRAY}${name}: —${RESET}`);
    return;
  }
  const over = maxLength && value.length > maxLength;
  const lenInfo = maxLength ? ` ${DIM}(${value.length}/${maxLength}자${over ? " ⚠️ 초과" : ""})${RESET}` : "";
  // 긴 텍스트는 첫 80자만 미리보기
  const preview = value.length > 80 ? value.slice(0, 80).replace(/\n/g, " ") + "…" : value;
  console.log(`  ${DIM}${name}:${RESET} ${preview}${lenInfo}`);
}

async function convertSite(siteId) {
  const formData = new FormData();
  formData.append("text", SAMPLE_RESUME);
  formData.append("site", siteId);

  const start = Date.now();
  const res = await fetch(`${BASE_URL}/api/resume/convert`, {
    method: "POST",
    body: formData,
  });
  const elapsed = Date.now() - start;

  const data = await res.json();

  if (!res.ok) {
    console.log(`${RED}✗ 오류: ${data.error}${RESET}`);
    return null;
  }

  console.log(`${GREEN}✓ 완료${RESET} ${GRAY}(${elapsed}ms)${RESET}\n`);

  const { result } = data;

  // 섹션별 출력
  let totalFields = 0;
  let filledFields = 0;
  let overLimitFields = 0;

  for (const section of result.sections) {
    sectionTitle(section.title);

    if (section.fields) {
      for (const f of section.fields) {
        totalFields++;
        if (f.value && f.value !== "정보 없음" && f.value !== "") filledFields++;
        if (f.maxLength && f.value?.length > f.maxLength) overLimitFields++;
        field(f.name, f.value, f.maxLength);
      }
    }

    if (section.repeatable && section.items) {
      for (const item of section.items) {
        console.log(`\n  ${DIM}[ ${item.label} ]${RESET}`);
        for (const f of item.fields) {
          totalFields++;
          if (f.value && f.value !== "정보 없음" && f.value !== "") filledFields++;
          if (f.maxLength && f.value?.length > f.maxLength) overLimitFields++;
          field("  " + f.name, f.value, f.maxLength);
        }
      }
    }
  }

  // 요약 통계
  const fillRate = totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0;
  console.log(`\n${DIM}${"─".repeat(40)}${RESET}`);
  console.log(`${DIM}필드 채움률: ${filledFields}/${totalFields} (${fillRate}%)${overLimitFields > 0 ? `  ⚠️ 글자수 초과: ${overLimitFields}개` : ""}${RESET}`);

  return { siteId, fillRate, overLimitFields, elapsed };
}

// ── main ──────────────────────────────────────────────────

const args = process.argv.slice(2).filter(a => ALL_SITES.includes(a));
const targets = args.length > 0 ? args : ALL_SITES;

console.log(`\n${BOLD}이력서 변환기 검증${RESET}  ${GRAY}샘플 이력서: 김지훈 (5년차 프론트엔드)${RESET}`);
console.log(`${GRAY}대상: ${targets.join(", ")}${RESET}`);

const summary = [];

for (const siteId of targets) {
  header(siteId.toUpperCase());
  process.stdout.write(`  변환 중...  `);
  try {
    const stat = await convertSite(siteId);
    if (stat) summary.push(stat);
  } catch (err) {
    console.log(`${RED}✗ 요청 실패: ${err.message}${RESET}`);
    console.log(`${GRAY}  서버가 실행 중인지 확인하세요: ${BASE_URL}${RESET}`);
  }
}

// 최종 요약
if (summary.length > 1) {
  console.log(`\n${BOLD}${"═".repeat(60)}${RESET}`);
  console.log(`${BOLD}  전체 결과 요약${RESET}\n`);
  for (const s of summary) {
    const bar = "█".repeat(Math.round(s.fillRate / 5)) + "░".repeat(20 - Math.round(s.fillRate / 5));
    const warn = s.overLimitFields > 0 ? `  ${YELLOW}⚠ 글자수 초과 ${s.overLimitFields}개${RESET}` : "";
    console.log(`  ${s.siteId.padEnd(12)} ${bar} ${s.fillRate}%${warn}  ${GRAY}${s.elapsed}ms${RESET}`);
  }
  console.log();
}

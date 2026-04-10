@AGENTS.md

# JobFit - 커리어 편집샵

## 제품 컨셉
타사 공고(Scraped Data)를 통합하여 유저에게 최소 입력(3-Key: 직무/희망급여/지역) 기반의 초정밀 매칭 리포트를 제공하는 커리어 편집샵.

## BM
프리미엄(Freemium) 모델
- 1순위 공고: 무료 공개 (상세 정보 전체 노출)
- 2~10순위 공고: 블러 처리 → 9,900원 결제 시 잠금 해제
- 제휴 수익: 부족 스킬 기반 강의 링크 자동 노출 (Affiliate)

## 타겟 유저
- **20대 알바**: 시급/거리 중심 꿀알바 큐레이션
- **3040 커리어**: 연봉 점프 가능성 분석 & 정밀 이직 리포트
- **5060 재취업**: 안심 일자리 자동 알림 & 이력서/지원 대행

## 기술 스택
- **Frontend**: Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Backend API**: Next.js Route Handlers (`/api/match`)
- **DB/Auth (미구현)**: Supabase 예정
- **크롤러 (미구현)**: Playwright 기반 Python/PowerShell 예정
- **결제 (미구현)**: PG사 연동 예정 (현재는 데모 모달)

## 프로젝트 구조
```
src/
├── app/
│   ├── page.tsx              # 홈 - 3-Key 입력 화면
│   ├── layout.tsx            # 루트 레이아웃 (다크 테마)
│   ├── globals.css           # 글로벌 스타일 (커스텀 테마 변수)
│   ├── report/page.tsx       # 매칭 리포트 페이지
│   └── api/match/route.ts    # 매칭 API (POST)
├── components/
│   ├── Header.tsx            # 상단 헤더/네비게이션
│   ├── SearchForm.tsx        # 3-Key 입력 폼 (client component)
│   ├── ReportContent.tsx     # 리포트 본문 (1순위 공개 + 나머지 블러)
│   └── PaymentModal.tsx      # 결제 모달 (데모)
└── lib/
    └── jobs.ts               # 목업 공고 데이터 + 매칭 스코어링 로직
```

## 매칭 로직 (`lib/jobs.ts`)
- 직무 매칭: 40점 (제목/태그 키워드 일치)
- 지역 매칭: 30점 (지역명 포함 여부)
- 급여 매칭: 30점 (희망 급여와의 차이 비율)
- 결과를 점수 내림차순 정렬, 상위 10개 반환

## 현재 상태 (MVP 완료)
- [x] 3-Key 입력 홈페이지
- [x] 매칭 API + 스코어링
- [x] 1순위 무료 공개 리포트
- [x] 2~10순위 블러 + 결제 유도 오버레이
- [x] 결제 모달 (데모 - 2초 후 자동 잠금 해제)
- [x] 부족 스킬 기반 제휴 강의 추천 영역
- [x] 다크 테마 + 그라디언트 UI

## 다음 단계 (TODO)
- [ ] Supabase 연동 (유저 인증, 결제 기록 저장)
- [ ] Playwright 크롤러 구현 (사람인, 잡코리아, 알바몬 등)
- [ ] 공고 중복 제거 + AI 태깅 파이프라인
- [ ] 실제 PG사 결제 연동 (토스페이먼츠 등)
- [ ] 모바일 반응형 최적화
- [ ] SEO 메타데이터 강화
- [ ] 5060 타겟용 이력서 대행 기능

## 디자인 시스템
- 다크 배경 (`#0f0f1a`) + 보라 액센트 (`#6c5ce7`)
- 카드 배경: `#1a1a2e`, 보더: `#2d2d44`
- 성공(초록): `#00cec9`, 경고(노랑): `#fdcb6e`
- `.gradient-text`, `.glow-btn`, `.blur-lock`, `.pulse-cta` 클래스 활용

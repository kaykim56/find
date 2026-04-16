import Link from "next/link";
import Header from "@/components/Header";

export const metadata = {
  title: "세컨드 커리어 | Find",
  description:
    "경험 있는 분들이 유연한 조건으로 다시 일할 수 있도록, 기업과 직접 연결합니다.",
};

export default function SecondCareerLanding() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-3xl mx-auto px-4 pt-16 pb-12 text-center anim-fade-up">
          <span className="inline-block px-3 py-1 rounded-full border border-card-border text-[11px] text-foreground/50 mb-6">
            New · 세컨드 커리어
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
            경험은 그대로,
            <br />
            조건은 유연하게.
          </h1>
          <p className="mt-5 text-foreground/55 text-base sm:text-lg leading-relaxed">
            오랜 커리어를 쌓아온 분들이 합리적인 조건으로
            <br className="hidden sm:block" />
            다시 일할 수 있도록, 기업과 직접 연결합니다.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/second-career/onboarding"
              className="glow-btn px-6 py-3 rounded-xl font-medium text-sm pulse-cta"
            >
              프로필 등록하기
            </Link>
            <Link
              href="/second-career/employer"
              className="px-6 py-3 rounded-xl font-medium text-sm border border-card-border text-foreground/80 hover:border-foreground/30 transition-colors"
            >
              기업 채용담당자이신가요?
            </Link>
          </div>

          <div className="mt-4">
            <Link
              href="/second-career/onboarding?demo=true"
              className="text-xs text-foreground/45 hover:text-foreground/70 transition-colors underline underline-offset-4"
            >
              먼저 체험해보기 — 샘플 데이터로 둘러보세요
            </Link>
          </div>

          <p className="mt-6 text-xs text-foreground/35">
            지원자 전면 무료 · 자발적 의사에 기반한 매칭
          </p>
        </section>

        {/* How it works */}
        <section className="max-w-4xl mx-auto px-4 py-12">
          <h2 className="text-center text-xs tracking-widest text-foreground/40 mb-8">
            HOW IT WORKS
          </h2>
          <div className="grid sm:grid-cols-3 gap-3 anim-stagger">
            <StepCard
              n="01"
              title="경력과 강점을 등록"
              body="이력서·경력기술서·포트폴리오를 올리면 구조화된 프로필이 만들어집니다."
            />
            <StepCard
              n="02"
              title="희망 조건을 제시"
              body="근무 형태와 희망 연봉 밴드를 직접 선택합니다. 직전 연봉은 비공개로 유지됩니다."
            />
            <StepCard
              n="03"
              title="기업의 제안을 수락"
              body="조건이 맞는 기업의 제안이 오면 수락 시에만 연락처가 공개됩니다."
            />
          </div>
        </section>

        {/* For candidates */}
        <section className="max-w-4xl mx-auto px-4 py-12">
          <div className="rounded-2xl border border-card-border bg-card-bg p-8 sm:p-10 anim-fade-up">
            <p className="text-xs tracking-widest text-foreground/40 mb-3">
              FOR CANDIDATES
            </p>
            <h3 className="text-2xl font-semibold mb-3">
              경력을 살리는 가장 빠른 길
            </h3>
            <p className="text-foreground/60 leading-relaxed text-sm">
              오랜 커리어에서 얻은 직전 연봉이 재취업의 장벽이 되곤 합니다.
              세컨드 커리어는 본인이 수용 가능한 조건을 직접 제시하고, 경력
              대비 합리적인 제안을 받을 수 있도록 돕습니다.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-foreground/70">
              <Bullet>직전 연봉은 기업에 노출되지 않습니다</Bullet>
              <Bullet>실명·이니셜·익명 중 공개 범위를 직접 선택</Bullet>
              <Bullet>정규직·계약·프로젝트·자문 중 원하는 형태만</Bullet>
              <Bullet>제안 수락 전까지 연락처는 비공개</Bullet>
            </ul>
            <Link
              href="/second-career/onboarding"
              className="inline-block mt-8 glow-btn px-5 py-2.5 rounded-lg text-sm font-medium"
            >
              프로필 등록 시작하기 →
            </Link>
          </div>
        </section>

        {/* For employers */}
        <section className="max-w-4xl mx-auto px-4 py-12">
          <div className="rounded-2xl border border-card-border bg-card-bg/50 p-8 sm:p-10 anim-fade-up">
            <p className="text-xs tracking-widest text-foreground/40 mb-3">
              FOR EMPLOYERS
            </p>
            <h3 className="text-2xl font-semibold mb-3">
              검증된 시니어 인재를 합리적인 단가로
            </h3>
            <p className="text-foreground/60 leading-relaxed text-sm">
              10년 이상 경력의 실무자를 프로젝트 예산에 맞는 조건으로 만날 수
              있습니다. 구독 기반 검색 + 매칭 성사 시에만 성공보수를 지불하는
              구조로, 기존 헤드헌팅 대비 비용 부담이 낮습니다.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-foreground/70">
              <Bullet>구독으로 프로필 검색·열람 무제한</Bullet>
              <Bullet>매칭 성사 시에만 성공보수 (업계 대비 절반 수준)</Bullet>
              <Bullet>고용촉진장려금 대상자 태그 제공</Bullet>
              <Bullet>지원자의 수락이 있어야 컨택 가능</Bullet>
            </ul>
            <Link
              href="/second-career/employer"
              className="inline-block mt-8 px-5 py-2.5 rounded-lg text-sm font-medium border border-card-border text-foreground/80 hover:border-foreground/30 transition-colors"
            >
              기업 도입 문의하기 →
            </Link>
          </div>
        </section>

        {/* FAQ mini */}
        <section className="max-w-3xl mx-auto px-4 py-16">
          <h2 className="text-center text-xs tracking-widest text-foreground/40 mb-8">
            자주 묻는 질문
          </h2>
          <div className="space-y-3">
            <Faq
              q="왜 연봉을 낮춰 제시해야 하나요?"
              a="강제가 아닙니다. 본인이 수용 가능한 조건을 직접 선택하는 기능이며, 희망 연봉은 본인의 자발적 의사로만 결정합니다."
            />
            <Faq
              q="직전 연봉이 공개되나요?"
              a="아니요. 어떤 경우에도 기업에 직전 연봉의 실제 수치가 노출되지 않으며, 밴드 정보도 공개되지 않습니다."
            />
            <Faq
              q="연령 제한이 있나요?"
              a="없습니다. 연령은 검색 조건이 아니며, 누구나 자발적으로 이 기능을 이용할 수 있습니다."
            />
            <Faq
              q="비용이 드나요?"
              a="지원자는 전면 무료입니다. 비용은 기업 측에서만 부담합니다."
            />
          </div>
        </section>
      </main>
    </div>
  );
}

function StepCard({
  n,
  title,
  body,
}: {
  n: string;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-xl border border-card-border bg-card-bg p-5">
      <div className="text-[11px] tracking-widest text-foreground/40 mb-2">
        {n}
      </div>
      <div className="text-sm font-medium text-foreground/90 mb-2">{title}</div>
      <p className="text-xs text-foreground/55 leading-relaxed">{body}</p>
    </div>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="text-success mt-0.5 shrink-0">✓</span>
      <span>{children}</span>
    </li>
  );
}

function Faq({ q, a }: { q: string; a: string }) {
  return (
    <details className="group rounded-xl border border-card-border bg-card-bg/40 px-5 py-4 open:bg-card-bg transition-colors">
      <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-medium text-foreground/85">
        <span>{q}</span>
        <span className="text-foreground/40 text-xs transition-transform group-open:rotate-180">
          ▾
        </span>
      </summary>
      <p className="mt-3 text-xs text-foreground/55 leading-relaxed">{a}</p>
    </details>
  );
}

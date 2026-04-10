import SearchForm from "@/components/SearchForm";
import ScrapeStatus from "@/components/ScrapeStatus";
import Link from "next/link";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-2xl flex flex-col gap-10">

        <div className="flex flex-col gap-3">
          <h1 className="text-5xl font-bold tracking-tight text-foreground leading-none">
            Find
          </h1>
          <p className="text-sm tracking-wide" style={{ color: "#aaaaaa" }}>
            원하는 일자리를 한 줄로 검색하세요
          </p>
        </div>

        <SearchForm />

        <div className="flex flex-col gap-2">
          <ScrapeStatus />
        </div>

        <div className="border-t" style={{ borderColor: "#1a1a1a" }}>
          <Link
            href="/resume"
            className="flex items-center justify-between py-5 group transition-all"
          >
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground/60 group-hover:text-foreground transition-colors">
                이력서 변환기
              </p>
              <p className="text-xs" style={{ color: "#444" }}>
                사람인 · 잡코리아 · 원티드 · 인크루트 · 점핏 · 리멤버
              </p>
            </div>
            <svg
              width="15"
              height="15"
              viewBox="0 0 15 15"
              fill="none"
              className="text-foreground/20 group-hover:text-foreground/50 transition-colors flex-shrink-0"
            >
              <path
                d="M2 7.5h11M9 3.5l4 4-4 4"
                stroke="currentColor"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </Link>
        </div>

      </div>
    </main>
  );
}

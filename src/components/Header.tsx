import Link from "next/link";

export default function Header() {
  return (
    <header className="border-b border-card-border bg-card-bg/80 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="text-xl font-bold gradient-text">
          Find
        </Link>
        <nav className="flex items-center gap-4 text-sm text-foreground/60">
          <Link
            href="/second-career"
            className="hidden sm:inline hover:text-foreground/90 transition-colors"
          >
            세컨드 커리어
          </Link>
          <Link
            href="/resume"
            className="hidden sm:inline hover:text-foreground/90 transition-colors"
          >
            이력서 변환
          </Link>
          <span className="px-3 py-1 rounded-full bg-accent/20 text-accent-light text-xs font-medium">
            Beta
          </span>
        </nav>
      </div>
    </header>
  );
}

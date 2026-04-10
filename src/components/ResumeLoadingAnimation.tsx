"use client";

import { useMemo } from "react";

/* 사이트별 양식 섹션 목록 */
const SITE_SECTIONS: Record<string, string[]> = {
  saramin: ["기본정보", "학력", "경력", "자격증", "어학", "보유기술", "자기소개서"],
  jobkorea: ["인적사항", "학력사항", "경력사항", "자격/어학", "스킬", "자기소개서"],
  wanted: ["기본정보", "한 줄 소개", "경력", "프로젝트", "학력", "스킬", "자기소개"],
  incruit: ["인적사항", "학력", "경력", "자격증", "어학능력", "수상내역", "자기소개서"],
  jumpit: ["기본정보", "한 줄 소개", "기술스택", "경력", "프로젝트", "학력", "자기소개"],
  remember: ["기본정보", "희망조건", "경력요약", "경력사항", "학력", "자격증 및 어학", "스킬 및 툴", "자기소개"],
};

const SECTION_ICONS: Record<string, string> = {
  기본정보: "👤", 인적사항: "👤",
  학력: "🎓", 학력사항: "🎓",
  경력: "💼", 경력사항: "💼", 경력요약: "💼",
  자격증: "📜", "자격/어학": "📜", "자격증 및 어학": "📜",
  어학: "🌐", 어학능력: "🌐",
  보유기술: "⚙️", 스킬: "⚙️", 기술스택: "⚙️", "스킬 및 툴": "⚙️",
  자기소개서: "✍️", 자기소개: "✍️",
  "한 줄 소개": "💬",
  프로젝트: "📁",
  수상내역: "🏆",
  희망조건: "🎯",
};

export default function ResumeLoadingAnimation({
  siteName,
  siteId,
  siteColor,
  streamingText,
}: {
  siteName?: string;
  siteId?: string;
  siteColor?: string;
  streamingText: string;
}) {
  const sections = SITE_SECTIONS[siteId ?? ""] ?? SITE_SECTIONS.saramin;
  const color = siteColor ?? "#ededed";

  /* 스트리밍 텍스트에서 완료/진행 중 섹션 감지 */
  const { completed, activeIndex } = useMemo(() => {
    const done: Set<number> = new Set();
    let lastFound = -1;

    sections.forEach((title, i) => {
      // "title":"섹션명" 패턴이 스트림에 나타났는지 확인
      const patterns = [
        `"title":"${title}"`,
        `"title": "${title}"`,
        `"title" : "${title}"`,
      ];
      if (patterns.some((p) => streamingText.includes(p))) {
        done.add(i);
        if (i > lastFound) lastFound = i;
      }
    });

    // 다음 섹션이 활성 (현재 작성 중)
    const active = lastFound >= 0 ? Math.min(lastFound + 1, sections.length - 1) : 0;
    // 마지막으로 감지된 섹션까지는 모두 완료 처리
    if (lastFound >= 0) {
      for (let i = 0; i <= lastFound; i++) done.add(i);
    }
    return { completed: done, activeIndex: done.has(sections.length - 1) ? -1 : active };
  }, [streamingText, sections]);

  const progress = Math.round((completed.size / sections.length) * 100);

  return (
    <div className="flex items-center justify-center min-h-[60vh] lg:min-h-screen">
      <div className="w-full max-w-sm mx-auto px-4">

        {/* 상단: 사이트명 + 프로그레스 */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full"
                style={{ background: color, animation: "pulse 2s ease-in-out infinite" }}
              />
              <span className="text-xs font-medium" style={{ color: "rgba(237,237,237,0.5)" }}>
                {siteName ?? "사이트"} 양식으로 변환 중
              </span>
            </div>
            <span className="text-xs tabular-nums" style={{ color: "rgba(237,237,237,0.3)" }}>
              {progress}%
            </span>
          </div>

          {/* 프로그레스 바 */}
          <div className="h-1 rounded-full overflow-hidden" style={{ background: "rgba(237,237,237,0.06)" }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${progress}%`,
                background: color,
                opacity: 0.7,
                transition: "width 0.6s ease-out",
              }}
            />
          </div>
        </div>

        {/* 섹션 리스트 */}
        <div className="space-y-1">
          {sections.map((title, i) => {
            const isDone = completed.has(i);
            const isActive = i === activeIndex;

            return (
              <div
                key={title}
                className="relative rounded-lg overflow-hidden"
                style={{
                  transition: "all 0.4s ease",
                  background: isActive
                    ? "rgba(237,237,237,0.04)"
                    : isDone
                      ? "rgba(237,237,237,0.02)"
                      : "transparent",
                  border: isActive
                    ? "1px solid rgba(237,237,237,0.08)"
                    : "1px solid transparent",
                }}
              >
                {/* 활성 섹션 shimmer */}
                {isActive && (
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background: `linear-gradient(90deg, transparent 0%, ${color}08 50%, transparent 100%)`,
                      animation: "shimmer 2s ease-in-out infinite",
                    }}
                  />
                )}

                <div className="relative flex items-center gap-3 px-3 py-2.5">
                  {/* 상태 아이콘 */}
                  <div
                    className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0 text-xs"
                    style={{
                      background: isDone
                        ? `${color}18`
                        : isActive
                          ? "rgba(237,237,237,0.06)"
                          : "rgba(237,237,237,0.03)",
                      transition: "all 0.4s ease",
                    }}
                  >
                    {isDone ? (
                      <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                        <path
                          d="M2.5 6L5 8.5L9.5 3.5"
                          stroke={color}
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ opacity: 0.8 }}
                        />
                      </svg>
                    ) : (
                      <span style={{ opacity: isActive ? 0.6 : 0.3 }}>
                        {SECTION_ICONS[title] ?? "📄"}
                      </span>
                    )}
                  </div>

                  {/* 섹션명 */}
                  <span
                    className="text-sm flex-1"
                    style={{
                      color: isDone
                        ? "rgba(237,237,237,0.6)"
                        : isActive
                          ? "rgba(237,237,237,0.5)"
                          : "rgba(237,237,237,0.2)",
                      transition: "color 0.4s ease",
                    }}
                  >
                    {title}
                  </span>

                  {/* 상태 표시 */}
                  {isDone && (
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded"
                      style={{
                        color,
                        opacity: 0.5,
                        background: `${color}0a`,
                      }}
                    >
                      완료
                    </span>
                  )}
                  {isActive && (
                    <div className="flex gap-0.5">
                      {[0, 0.15, 0.3].map((d) => (
                        <span
                          key={d}
                          className="w-1 h-1 rounded-full"
                          style={{
                            background: color,
                            opacity: 0.5,
                            animation: `dotBounce 1s ${d}s ease-in-out infinite`,
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* 활성 섹션: 스켈레톤 라인 */}
                {isActive && (
                  <div className="px-3 pb-3 pt-0.5 space-y-1.5">
                    {[65, 85, 45].map((w, j) => (
                      <div
                        key={j}
                        className="h-1.5 rounded"
                        style={{
                          width: `${w}%`,
                          background: "rgba(237,237,237,0.04)",
                          animation: `skeletonPulse 1.5s ${j * 0.2}s ease-in-out infinite`,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* 하단 텍스트 */}
        <div className="mt-6 text-center">
          <p className="text-[11px]" style={{ color: "rgba(237,237,237,0.2)" }}>
            AI가 이력서를 분석하여 각 섹션을 재구성하고 있습니다
          </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
        @keyframes shimmer {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(100%); }
        }
        @keyframes dotBounce {
          0%, 100% { opacity: 0.3; transform: scale(1); }
          50% { opacity: 0.8; transform: scale(1.4); }
        }
        @keyframes skeletonPulse {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 0.7; }
        }
      `}</style>
    </div>
  );
}

"use client";

import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import SearchForm from "@/components/SearchForm";
import { SITE_SCHEMAS } from "@/lib/site-schemas";
import { setPendingResume } from "@/lib/resume-transfer";

type Tab = "search" | "resume";

export default function Home() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("search");
  const [selectedSite, setSelectedSite] = useState("saramin");
  const [file, setFile] = useState<File | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const subtitle: Record<Tab, string> = {
    search: "원하는 조건 한줄이면 딱 맞는 공고 찾아드려요",
    resume: "AI가 알아서 지원양식에 맞춰드려요",
  };

  function handleFile(f: File) {
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "doc", "txt"].includes(ext ?? "")) return;
    if (f.size > 10 * 1024 * 1024) return;
    setFile(f);
  }

  function goToResume() {
    if (file) {
      setPendingResume(file, selectedSite);
    }
    router.push(`/resume?site=${selectedSite}`);
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 sm:px-6">
      <div className="w-full max-w-2xl flex flex-col gap-6 sm:gap-10">

        {/* 타이틀 */}
        <div className="flex flex-col gap-3">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-none">
            Find
          </h1>
          <p
            className="text-sm tracking-wide transition-all duration-300"
            style={{ color: "#aaaaaa" }}
            key={tab}
          >
            {subtitle[tab]}
          </p>
        </div>

        {/* 탭 */}
        <div className="flex gap-1 p-1 rounded-xl self-start" style={{ background: "#111" }}>
          {([
            { id: "search" as Tab, label: "공고 찾기" },
            { id: "resume" as Tab, label: "이력서 변환" },
          ]).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="px-5 py-2 rounded-lg text-sm font-medium transition-all"
              style={
                tab === t.id
                  ? { background: "#ededed", color: "#0a0a0a" }
                  : { color: "#555" }
              }
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* 탭 컨텐츠 */}
        <div className="min-h-[280px]">

          {/* ── 공고 찾기 ── */}
          {tab === "search" && <SearchForm />}

          {/* ── 이력서 변환 ── */}
          {tab === "resume" && (
            <div className="flex flex-col gap-6">

              {/* 플랫폼 선택 */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {SITE_SCHEMAS.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => setSelectedSite(s.id)}
                    className="px-3 py-2.5 text-left rounded-lg border transition-all"
                    style={
                      selectedSite === s.id
                        ? { borderColor: "#ededed", background: "#ededed", color: "#0a0a0a" }
                        : { borderColor: "#1c1c1c", background: "transparent", color: "#505050" }
                    }
                  >
                    <span className="font-medium block text-[13px]">{s.name}</span>
                    <span className="text-[10px] block mt-0.5 leading-tight opacity-50">{s.target}</span>
                  </button>
                ))}
              </div>

              {/* 파일 업로드 */}
              <div
                className="rounded-xl border-2 border-dashed p-5 sm:p-8 text-center cursor-pointer transition-all"
                style={{
                  borderColor: dragOver ? "#ededed" : "#1c1c1c",
                  background: dragOver ? "#111" : "transparent",
                }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.txt"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
                />
                {file ? (
                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-foreground/80">{file.name}</p>
                    <p className="text-xs text-foreground/25">
                      {(file.size / 1024).toFixed(0)} KB · 클릭하여 다시 선택
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-foreground/25 mx-auto">
                      <path d="M10 13V4M10 4L7 7M10 4l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                      <path d="M3 14v1a2 2 0 002 2h10a2 2 0 002-2v-1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                    </svg>
                    <div className="space-y-0.5">
                      <p className="text-sm text-foreground/40">파일을 드래그하거나 클릭</p>
                      <p className="text-xs text-foreground/20">PDF, DOCX, TXT</p>
                    </div>
                  </div>
                )}
              </div>

              {/* 변환 버튼 */}
              <button
                onClick={goToResume}
                className="w-full py-3.5 rounded-xl font-medium text-sm glow-btn transition-all"
              >
                {SITE_SCHEMAS.find((s) => s.id === selectedSite)?.name} 양식으로 변환
              </button>
            </div>
          )}
        </div>

      </div>
    </main>
  );
}

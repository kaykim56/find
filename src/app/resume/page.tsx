"use client";

import { useState, useRef, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SITE_SCHEMAS } from "@/lib/site-schemas";
import { consumePendingResume } from "@/lib/resume-transfer";
import { saveResume } from "@/lib/resume-storage";
import Link from "next/link";
import ResumeLoadingAnimation from "@/components/ResumeLoadingAnimation";
import { Document, Paragraph, TextRun, HeadingLevel, Packer } from "docx";

// ── Types ─────────────────────────────────────────────────
type Phase = "idle" | "loading" | "done" | "error";

interface Field { name: string; value: string; maxLength?: number; }
interface RepeatItem { label: string; fields: Field[]; }
interface Section { title: string; fields?: Field[]; repeatable?: boolean; items?: RepeatItem[]; }
interface ConvertResult { site: string; sections: Section[]; }

// ── Icons ─────────────────────────────────────────────────
function UploadIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" className="text-foreground/25">
      <path d="M10 13V4M10 4L7 7M10 4l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M3 14v1a2 2 0 002 2h10a2 2 0 002-2v-1" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
    </svg>
  );
}
function FileIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-foreground/35 flex-shrink-0">
      <path d="M9 2H4a1 1 0 00-1 1v10a1 1 0 001 1h8a1 1 0 001-1V6L9 2z" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M9 2v4h4" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function CopyIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <rect x="4" y="4" width="6" height="6" rx="1" stroke="currentColor" strokeWidth="1.2"/>
      <path d="M2 8V2h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}
function ChevronIcon() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
      <path d="M2 4l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

// ── Sample ────────────────────────────────────────────────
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
  - TypeScript 마이그레이션 리드 (3개월 내 완료)

- 토스 (2022.07 ~ 현재) / 시니어 프론트엔드 엔지니어 / 송금 서비스팀
  - 토스 송금 플로우 리디자인 — 전환율 18% 향상
  - React Native 이식으로 iOS/Android 동시 출시
  - 팀 내 코드 리뷰 문화 도입 및 FE 길드 운영

기술스택: React, TypeScript, Next.js, React Native, GraphQL, Recoil, Tailwind CSS, Node.js, AWS
자격증: 정보처리기사 (2018.08)
어학: OPIC IH (2021.05)
GitHub: github.com/jihunkim-dev

자기소개:
5년 이상 대형 서비스의 프론트엔드를 개발해온 엔지니어입니다. 카카오에서 수천만 유저가 사용하는 메시지 서비스를 운영하며 성능 최적화 경험을 쌓았고, 토스에서는 금융 UX 설계에 집중하고 있습니다.`;

// ── Main ──────────────────────────────────────────────────
export default function ResumePage() {
  return (
    <Suspense>
      <ResumePageInner />
    </Suspense>
  );
}

function ResumePageInner() {
  const searchParams = useSearchParams();
  const [phase, setPhase] = useState<Phase>("idle");
  const [selectedSite, setSelectedSite] = useState(
    SITE_SCHEMAS.some((s) => s.id === searchParams.get("site"))
      ? searchParams.get("site")!
      : "saramin"
  );
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [textInput, setTextInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [siteInfo, setSiteInfo] = useState<{ id: string; name: string; color: string } | null>(null);
  const [error, setError] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [copiedField, setCopiedField] = useState("");
  const [copiedAll, setCopiedAll] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const selectedSchema = SITE_SCHEMAS.find((s) => s.id === selectedSite)!;
  const showSplit = phase !== "idle";
  const didAutoConvert = useRef(false);

  // 홈에서 파일을 넘겨받았으면 자동 변환 시작
  useEffect(() => {
    if (didAutoConvert.current) return;
    const pending = consumePendingResume();
    if (pending) {
      didAutoConvert.current = true;
      setFile(pending.file);
      setSelectedSite(pending.siteId);
      setInputMode("file");
      convert(pending.siteId, pending.file);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── File handler ────────────────────────────────────────
  function handleFile(f: File) {
    const ext = f.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx", "doc", "txt"].includes(ext ?? "")) {
      setError("PDF, DOCX, TXT 파일만 업로드 가능합니다.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("파일 크기는 10MB 이하만 가능합니다.");
      return;
    }
    setFile(f);
    setError("");
  }

  // ── Conversion (streaming) ───────────────────────────────
  async function convert(siteId: string = selectedSite, overrideFile?: File) {
    const useFile = overrideFile ?? file;
    if (inputMode === "file" && !useFile && !overrideFile) { setError("파일을 업로드해주세요."); return; }
    if (inputMode === "text" && !textInput.trim() && !overrideFile) { setError("이력서 내용을 입력해주세요."); return; }

    setSelectedSite(siteId);
    setPhase("loading");
    setResult(null);
    setError("");
    setStreamingText("");

    try {
      const formData = new FormData();
      if (useFile) formData.append("file", useFile);
      else formData.append("text", textInput);
      formData.append("site", siteId);

      const res = await fetch("/api/resume/convert", { method: "POST", body: formData });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "변환 중 오류가 발생했습니다.");
      }

      // 캐시 히트 → 일반 JSON 응답
      const contentType = res.headers.get("content-type") ?? "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        setResult(data.result);
        setSiteInfo(data.site);
        setPhase("done");
        return;
      }

      // 스트리밍 SSE 응답
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let fullText = "";
      let buffer = "";
      let lastStreamUpdate = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const event = JSON.parse(line.slice(6));

          if (event.type === "delta") {
            fullText += event.text;
            // 300ms throttle로 리렌더링 줄이기
            const now = Date.now();
            if (now - lastStreamUpdate > 300) {
              setStreamingText(fullText);
              lastStreamUpdate = now;
            }
            // 점진적 JSON 파싱 시도
            try {
              let raw = fullText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
              const js = raw.indexOf("{");
              const je = raw.lastIndexOf("}");
              if (js !== -1 && je !== -1) raw = raw.slice(js, je + 1);
              const parsed = JSON.parse(raw);
              setResult(parsed);
              setPhase("done");
            } catch {
              // JSON 아직 불완전 — 로딩 유지
            }
          } else if (event.type === "done") {
            setSiteInfo(event.site);
            setStreamingText(fullText);
            // 변환 성공 → 원본 이력서를 localStorage에 자동 저장
            // (추후 /jobs/[id] 상세 페이지에서 합격률 분석에 사용)
            if (typeof event.resumeText === "string" && event.resumeText.trim().length > 0) {
              saveResume({
                text: event.resumeText,
                source: useFile ? "file" : "text",
                fileName: useFile?.name,
              });
            }
            // 최종 파싱 — JSON 블록 추출 후 파싱
            let raw = fullText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
            // JSON 시작/끝 위치만 추출 (앞뒤 잡음 제거)
            const jsonStart = raw.indexOf("{");
            const jsonEnd = raw.lastIndexOf("}");
            if (jsonStart !== -1 && jsonEnd !== -1) {
              raw = raw.slice(jsonStart, jsonEnd + 1);
            }
            try {
              const parsed = JSON.parse(raw);
              setResult(parsed);
            } catch {
              console.error("파싱 실패 원본:", fullText);
              throw new Error("변환 결과 파싱 오류. 다시 시도해주세요.");
            }
            setPhase("done");
          } else if (event.type === "error") {
            throw new Error(event.error);
          }
        }
      }
    } catch (err) {
      setError((err as Error).message);
      setPhase("error");
    }
  }

  function resetAll() {
    setPhase("idle");
    setResult(null);
    setError("");
    setFile(null);
  }

  // ── Copy / Download ──────────────────────────────────────
  async function copyToClipboard(text: string, fieldId: string) {
    await navigator.clipboard.writeText(text);
    setCopiedField(fieldId);
    setTimeout(() => setCopiedField(""), 2000);
  }

  function resultToText(r: ConvertResult): string {
    const lines: string[] = [`[${r.site} 이력서]\n`];
    for (const section of r.sections) {
      lines.push(`■ ${section.title}`);
      if (section.fields)
        for (const f of section.fields)
          if (f.value && f.value !== "정보 없음") lines.push(`${f.name}: ${f.value}`);
      if (section.repeatable && section.items)
        for (const item of section.items) {
          lines.push(`  [ ${item.label} ]`);
          for (const f of item.fields)
            if (f.value && f.value !== "정보 없음") lines.push(`  ${f.name}: ${f.value}`);
        }
      lines.push("");
    }
    return lines.join("\n");
  }

  async function copyAll() {
    if (!result) return;
    await navigator.clipboard.writeText(resultToText(result));
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  }

  function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadTxt() {
    if (!result) return;
    setDownloadOpen(false);
    triggerDownload(new Blob([resultToText(result)], { type: "text/plain;charset=utf-8" }), `이력서_${result.site}.txt`);
  }

  async function downloadDocx() {
    if (!result) return;
    setDownloadOpen(false);
    const children: Paragraph[] = [new Paragraph({ text: `${result.site} 이력서`, heading: HeadingLevel.HEADING_1 })];
    for (const section of result.sections) {
      children.push(new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_2 }));
      if (section.fields)
        for (const f of section.fields)
          if (f.value && f.value !== "정보 없음")
            children.push(new Paragraph({ children: [new TextRun({ text: `${f.name}: `, bold: true }), new TextRun(f.value)] }));
      if (section.repeatable && section.items)
        for (const item of section.items) {
          children.push(new Paragraph({ text: item.label, heading: HeadingLevel.HEADING_3 }));
          for (const f of item.fields)
            if (f.value && f.value !== "정보 없음")
              children.push(new Paragraph({ children: [new TextRun({ text: `${f.name}: `, bold: true }), new TextRun(f.value)] }));
        }
      children.push(new Paragraph(""));
    }
    triggerDownload(await Packer.toBlob(new Document({ sections: [{ children }] })), `이력서_${result.site}.docx`);
  }

  async function downloadPdf() {
    if (!resultRef.current || !result) return;
    setDownloadOpen(false);
    const { default: jsPDF } = await import("jspdf");
    const { default: html2canvas } = await import("html2canvas");
    const canvas = await html2canvas(resultRef.current, { scale: 2, backgroundColor: "#0a0a0a" });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const ratio = canvas.height / canvas.width;
    const imgH = pageW * ratio;
    let yPos = 0;
    while (yPos < imgH) {
      if (yPos > 0) pdf.addPage();
      pdf.addImage(imgData, "PNG", 0, -yPos, pageW, pageW * ratio);
      yPos += pageH;
    }
    pdf.save(`이력서_${result.site}.pdf`);
  }

  const inputLabel = inputMode === "file" && file
    ? file.name
    : inputMode === "text" && textInput
    ? "텍스트 입력됨"
    : null;

  // ── Render ───────────────────────────────────────────────
  return (
    <div className="min-h-screen relative overflow-x-hidden">

      {/* ══ IDLE: 중앙 정렬 폼 ══════════════════════════════ */}
      <div
        style={{
          position: showSplit ? "absolute" : "relative",
          inset: showSplit ? "0" : undefined,
          opacity: showSplit ? 0 : 1,
          pointerEvents: showSplit ? "none" : "auto",
          transition: "opacity 280ms ease",
          zIndex: showSplit ? 0 : 1,
        }}
      >
        <div className="min-h-screen flex items-start justify-center">
          <div className="w-full max-w-xl px-5 py-10">

            {/* 헤더 */}
            <div className="mb-12">
              <Link href="/" className="text-xs text-foreground/25 hover:text-foreground/50 transition-colors">
                ← 홈으로
              </Link>
              <div className="mt-6 space-y-2">
                <h1 className="text-2xl font-semibold text-foreground/90">이력서 변환기</h1>
                <p className="text-sm text-foreground/30">
                  업로드한 이력서를 각 플랫폼 양식으로 자동 변환합니다
                </p>
              </div>
            </div>

            {/* 플랫폼 선택 */}
            <div className="mb-8 space-y-3">
              <label className="text-xs text-foreground/30 font-medium tracking-widest uppercase">플랫폼</label>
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
            </div>

            <div className="mb-8" style={{ borderTop: "1px solid #141414" }} />

            {/* 입력 방식 탭 */}
            <div className="mb-5 flex items-center justify-between gap-2 sm:gap-4">
              <div className="flex gap-1 p-1 rounded-lg" style={{ background: "#111111" }}>
                {(["file", "text"] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setInputMode(mode)}
                    className="px-4 py-1.5 rounded-md text-xs font-medium transition-all"
                    style={
                      inputMode === mode
                        ? { background: "#1c1c1c", color: "#ededed" }
                        : { color: "#444" }
                    }
                  >
                    {mode === "file" ? "파일 업로드" : "텍스트 입력"}
                  </button>
                ))}
              </div>
              <button
                onClick={() => { setInputMode("text"); setTextInput(SAMPLE_RESUME); setError(""); }}
                className="text-[11px] transition-colors"
                style={{ color: "#333" }}
                onMouseEnter={(e) => (e.currentTarget.style.color = "#666")}
                onMouseLeave={(e) => (e.currentTarget.style.color = "#333")}
              >
                샘플로 테스트
              </button>
            </div>

            {/* 파일 업로드 */}
            {inputMode === "file" && (
              <div
                className="rounded-xl border-2 border-dashed p-6 sm:p-10 text-center cursor-pointer transition-all mb-6"
                style={{ borderColor: dragOver ? "#ededed" : "#1c1c1c", background: dragOver ? "#111111" : "transparent" }}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input ref={fileInputRef} type="file" accept="*/*" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }} />
                {file ? (
                  <div className="space-y-2">
                    <div className="flex justify-center"><FileIcon /></div>
                    <p className="text-sm font-medium text-foreground/80">{file.name}</p>
                    <p className="text-xs text-foreground/25">{(file.size / 1024).toFixed(0)} KB · 클릭하여 다시 선택</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex justify-center"><UploadIcon /></div>
                    <div className="space-y-1">
                      <p className="text-sm text-foreground/40">파일을 드래그하거나 클릭하여 업로드</p>
                      <p className="text-xs text-foreground/20">PDF, DOCX, TXT — 최대 10MB</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 텍스트 입력 */}
            {inputMode === "text" && (
              <textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="이력서 내용을 붙여넣기 해주세요"
                rows={12}
                className="w-full rounded-xl p-4 text-sm text-foreground/70 outline-none resize-none transition-colors mb-6"
                style={{ background: "#111111", border: "1px solid #1c1c1c", lineHeight: 1.8 }}
                onFocus={(e) => (e.target.style.borderColor = "#2a2a2a")}
                onBlur={(e) => (e.target.style.borderColor = "#1c1c1c")}
              />
            )}

            {/* 에러 */}
            {error && (
              <div className="mb-5 px-4 py-3 rounded-lg text-xs"
                style={{ background: "rgba(239,68,68,0.06)", color: "#f87171", border: "1px solid rgba(239,68,68,0.12)" }}>
                {error}
              </div>
            )}

            {/* 변환 버튼 */}
            <button
              onClick={() => convert()}
              className="w-full py-3.5 rounded-xl font-medium text-sm glow-btn transition-all"
            >
              {selectedSchema.name} 양식으로 변환
            </button>

            <p className="text-center text-[11px] text-foreground/15 mt-4">
              개인정보는 서버에 저장되지 않습니다
            </p>
          </div>
        </div>
      </div>

      {/* ══ SPLIT: 사이드바 + 결과 패널 ═════════════════════ */}
      <div
        className="flex flex-col lg:flex-row"
        style={{
          position: showSplit ? "relative" : "absolute",
          inset: showSplit ? undefined : "0",
          opacity: showSplit ? 1 : 0,
          pointerEvents: showSplit ? "auto" : "none",
          transition: "opacity 280ms ease",
          minHeight: "100vh",
          zIndex: showSplit ? 1 : 0,
        }}
      >
        {/* ── 왼쪽 사이드바 ─────────────────────────────── */}
        <div
          className="flex-shrink-0 lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto border-b lg:border-b-0 lg:border-r"
          style={{ borderColor: "#111111" }}
        >
          <div className="px-6 py-7 lg:w-[280px]">

            <Link href="/" className="text-xs text-foreground/25 hover:text-foreground/50 transition-colors">
              ← 홈으로
            </Link>

            <p className="text-[11px] font-medium text-foreground/30 mt-6 mb-4 tracking-widest uppercase">
              이력서 변환기
            </p>

            {/* 플랫폼 목록 — 클릭 시 즉시 재변환 */}
            <div className="space-y-0.5">
              {SITE_SCHEMAS.map((s) => {
                const isActive = selectedSite === s.id;
                const isThisLoading = isActive && phase === "loading";
                return (
                  <button
                    key={s.id}
                    onClick={() => phase !== "loading" && convert(s.id)}
                    disabled={phase === "loading"}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors"
                    style={isActive ? { background: "#161616", color: "#e0e0e0" } : { background: "transparent", color: "#3a3a3a" }}
                    onMouseEnter={(e) => { if (!isActive) e.currentTarget.style.color = "#666"; }}
                    onMouseLeave={(e) => { if (!isActive) e.currentTarget.style.color = "#3a3a3a"; }}
                  >
                    <div>
                      <span className="text-[13px] font-medium block">{s.name}</span>
                      <span className="text-[10px] block mt-0.5 leading-tight" style={{ opacity: 0.35 }}>{s.target}</span>
                    </div>
                    {isThisLoading && (
                      <div className="w-3 h-3 border rounded-full animate-spin flex-shrink-0"
                        style={{ borderColor: "#2a2a2a", borderTopColor: "#777" }} />
                    )}
                    {isActive && !isThisLoading && (
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#333" }} />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="my-5" style={{ borderTop: "1px solid #111111" }} />

            {/* 입력 소스 */}
            {inputLabel && (
              <div className="flex items-center gap-2 px-1 mb-3">
                <FileIcon />
                <span className="text-[11px] text-foreground/25 truncate">{inputLabel}</span>
              </div>
            )}

            {/* 새 이력서 */}
            <button
              onClick={resetAll}
              className="w-full px-3 py-2 rounded-lg text-[12px] text-left transition-colors"
              style={{ color: "#3a3a3a" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#111111"; e.currentTarget.style.color = "#777"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#3a3a3a"; }}
            >
              새 이력서로 변환
            </button>
          </div>
        </div>

        {/* ── 오른쪽 결과 패널 ─────────────────────────────── */}
        <div className="flex-1 min-w-0">

          {/* 로딩 */}
          {phase === "loading" && (
            <ResumeLoadingAnimation
              siteName={SITE_SCHEMAS.find((s) => s.id === selectedSite)?.name}
              siteId={selectedSite}
              siteColor={SITE_SCHEMAS.find((s) => s.id === selectedSite)?.color}
              streamingText={streamingText}
            />
          )}

          {/* 에러 */}
          {phase === "error" && (
            <div className="flex items-center justify-center min-h-[60vh] lg:min-h-screen px-8">
              <div className="max-w-sm space-y-4 text-center">
                <p className="text-sm text-foreground/40">변환 중 문제가 발생했습니다</p>
                <p className="text-xs px-4 py-3 rounded-lg"
                  style={{ background: "rgba(239,68,68,0.06)", color: "#f87171", border: "1px solid rgba(239,68,68,0.12)" }}>
                  {error}
                </p>
                <button onClick={() => convert()}
                  className="text-xs text-foreground/30 hover:text-foreground/60 transition-colors">
                  다시 시도
                </button>
              </div>
            </div>
          )}

          {/* 결과 */}
          {phase === "done" && result && (
            <div className="px-4 sm:px-8 py-6 sm:py-10 max-w-2xl">

              {/* 결과 헤더 */}
              <div className="flex items-start justify-between mb-8 gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] text-foreground/25 font-medium tracking-widest uppercase">
                    {siteInfo?.name}
                  </p>
                  <h2 className="text-xl font-semibold text-foreground/85">변환 결과</h2>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0 pt-1">
                  <button
                    onClick={copyAll}
                    className="px-3 py-1.5 text-xs rounded-lg font-medium transition-all"
                    style={copiedAll
                      ? { background: "rgba(74,222,128,0.08)", color: "#4ade80" }
                      : { background: "#111111", color: "#777" }}
                  >
                    {copiedAll ? "복사됨" : "전체 복사"}
                  </button>
                  <div className="relative" onMouseLeave={() => setDownloadOpen(false)}>
                    <button
                      onClick={() => setDownloadOpen((v) => !v)}
                      className="px-3 py-1.5 text-xs rounded-lg font-medium flex items-center gap-1.5"
                      style={{ background: "#ededed", color: "#0a0a0a" }}
                    >
                      다운로드 <ChevronIcon />
                    </button>
                    {downloadOpen && (
                      <div className="absolute right-0 mt-1 rounded-lg overflow-hidden z-50 min-w-[110px]"
                        style={{ background: "#1a1a1a", border: "1px solid #222" }}>
                        {[{ label: "TXT", fn: downloadTxt }, { label: "DOCX", fn: downloadDocx }, { label: "PDF", fn: downloadPdf }].map(({ label, fn }) => (
                          <button key={label} onClick={fn}
                            className="w-full px-4 py-2.5 text-xs text-left transition-colors hover:bg-white/5"
                            style={{ color: "#aaa" }}>
                            {label} 다운로드
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 섹션 */}
              <div className="space-y-3" ref={resultRef}>
                {result.sections?.map((section, si) => (
                  <div key={si} className="rounded-xl border p-5 space-y-4"
                    style={{ background: "#111111", borderColor: "#1c1c1c" }}>
                    <h3 className="text-[11px] font-semibold text-foreground/30 tracking-widest uppercase">
                      {section.title}
                    </h3>
                    {section.fields?.map((field, fi) => (
                      <FieldItem key={fi} field={field} fieldId={`${si}-${fi}`}
                        copiedField={copiedField} onCopy={copyToClipboard} />
                    ))}
                    {section.repeatable && section.items?.map((item, ii) => (
                      <div key={ii} className="rounded-lg p-4 space-y-3"
                        style={{ background: "#0a0a0a", border: "1px solid #1c1c1c" }}>
                        <p className="text-[10px] font-semibold text-foreground/25 uppercase tracking-widest">
                          {item.label}
                        </p>
                        {item.fields?.map((field, fi) => (
                          <FieldItem key={fi} field={field} fieldId={`${si}-${ii}-${fi}`}
                            copiedField={copiedField} onCopy={copyToClipboard} />
                        ))}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

            </div>
          )}

        </div>
      </div>
    </div>
  );
}

// ── FieldItem ─────────────────────────────────────────────
function FieldItem({ field, fieldId, copiedField, onCopy }: {
  field: Field; fieldId: string; copiedField: string;
  onCopy: (text: string, id: string) => void;
}) {
  const isCopied = copiedField === fieldId;
  const isLong = (field.value?.length ?? 0) > 100;

  if (!field.value || field.value === "정보 없음" || field.value === "") {
    return (
      <div className="space-y-0.5">
        <p className="text-[11px] text-foreground/25">{field.name}</p>
        <p className="text-sm text-foreground/15 italic">—</p>
      </div>
    );
  }

  return (
    <div className="space-y-1 group">
      <div className="flex items-center justify-between">
        <p className="text-[11px] text-foreground/35 font-medium tracking-wide">{field.name}</p>
        <div className="flex items-center gap-2.5">
          {field.maxLength && isLong && (
            <span className="text-[10px] text-foreground/20">{field.value.length}/{field.maxLength}</span>
          )}
          <button
            onClick={() => onCopy(field.value, fieldId)}
            className="flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded-md transition-all opacity-0 group-hover:opacity-100"
            style={isCopied ? { color: "#4ade80" } : { color: "#444" }}
          >
            {isCopied ? <CheckIcon /> : <CopyIcon />}
            {isCopied ? "복사됨" : "복사"}
          </button>
        </div>
      </div>
      {isLong ? (
        <div className="text-sm text-foreground/70 px-4 py-3 rounded-lg whitespace-pre-wrap leading-relaxed"
          style={{ background: "#0a0a0a", borderLeft: "2px solid #1c1c1c" }}>
          {field.value}
        </div>
      ) : (
        <p className="text-sm text-foreground/75 leading-relaxed">{field.value}</p>
      )}
    </div>
  );
}

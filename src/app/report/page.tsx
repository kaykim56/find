import Header from "@/components/Header";
import ReportContent from "@/components/ReportContent";
import { Suspense } from "react";

export default function ReportPage() {
  return (
    <>
      <Header />
      <main className="flex-1 px-4 py-8 max-w-4xl mx-auto w-full">
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-20">
              <div className="text-center space-y-4">
                <div className="w-12 h-12 border-4 border-accent/30 border-t-accent rounded-full animate-spin mx-auto" />
                <p className="text-foreground/50">AI가 공고를 분석하고 있습니다...</p>
              </div>
            </div>
          }
        >
          <ReportContent />
        </Suspense>
      </main>
    </>
  );
}

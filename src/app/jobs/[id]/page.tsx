import Header from "@/components/Header";
import JobDetailContent from "@/components/JobDetailContent";

export default function JobDetailPage() {
  return (
    <>
      <Header />
      <main className="flex-1 px-4 py-8 max-w-4xl mx-auto w-full">
        <JobDetailContent />
      </main>
    </>
  );
}

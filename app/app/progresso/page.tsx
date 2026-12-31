import type { Metadata } from "next";
import { Backup } from "@/components/backup";
import { EraseData } from "@/components/erase-data";
import { ProgressPanel } from "@/components/progress-panel";
import { loadBankIndex } from "@/lib/bank";
import { listTopics } from "@/lib/content";

export const metadata: Metadata = { title: "Progresso", alternates: { canonical: "/app/progresso" } };

export default function Progress() {
  const topics = listTopics().map((t) => ({
    topicKey: `${t.area}/${t.slug}`,
    area: t.area,
    slug: t.slug,
    title: t.title,
  }));
  const questionIds = loadBankIndex().index.map((q) => q.id);
  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-extrabold">Progresso</h1>
      <ProgressPanel topics={topics} questionIds={questionIds} />
      <Backup />
      <EraseData />
    </div>
  );
}

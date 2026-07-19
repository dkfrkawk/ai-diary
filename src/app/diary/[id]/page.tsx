import { notFound } from "next/navigation";
import { getDiaryEntry } from "@/lib/actions/diary";
import { AiFeedbackPanel } from "@/components/AiFeedbackPanel";

const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "long",
});

export default async function DiaryEntryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const entry = await getDiaryEntry(id);

  if (!entry) {
    notFound();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-6 py-12">
      <div className="paper-surface rounded-2xl p-8 shadow-2xl shadow-black/40">
        <p className="font-mono text-xs tracking-wide text-ink/50 uppercase">
          {dateFormatter.format(entry.createdAt)}
        </p>
        <p className="mt-4 leading-relaxed whitespace-pre-wrap text-ink">
          {entry.content}
        </p>
      </div>
      <AiFeedbackPanel
        entryId={entry.id}
        initialStatus={entry.analysisStatus}
        initialMoodLabel={entry.moodLabel}
        initialSummary={entry.aiSummary}
        initialEncouragement={entry.aiEncouragement}
      />
    </div>
  );
}

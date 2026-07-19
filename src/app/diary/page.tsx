import Link from "next/link";
import { getDiaryEntries } from "@/lib/actions/diary";
import { DiaryEntryList } from "@/components/DiaryEntryList";

export default async function DiaryListPage() {
  const entries = await getDiaryEntries();

  return (
    <div className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
      <div className="mb-8 flex items-center justify-between">
        <h1 className="font-display text-2xl font-medium text-paper">
          저녁의 편지
        </h1>
        <Link
          href="/diary/new"
          className="rounded-full bg-ember px-4 py-2 font-medium text-ink transition hover:brightness-110"
        >
          + 새 일기
        </Link>
      </div>
      <DiaryEntryList entries={entries} />
    </div>
  );
}

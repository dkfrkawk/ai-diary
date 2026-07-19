"use client";

import Link from "next/link";
import { motion } from "motion/react";
import type { DiaryEntry } from "@prisma/client";

/** entry id로부터 -3~2도 사이의 고정된 tilt 값을 만든다 (매 렌더 동일, 레이아웃 흔들림 방지). */
function tiltForId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 500) / 100 - 3;
}

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 },
};

const dateFormatter = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function DiaryEntryCard({ entry }: { entry: DiaryEntry }) {
  const tilt = tiltForId(entry.id);
  const preview =
    entry.content.length > 80 ? `${entry.content.slice(0, 80)}…` : entry.content;

  return (
    <motion.div
      variants={cardVariants}
      whileHover={{ y: -4 }}
      transition={{ duration: 0.15 }}
    >
      <Link
        href={`/diary/${entry.id}`}
        className="paper-surface block rounded-xl p-5 shadow-lg shadow-black/20 transition-shadow hover:shadow-xl hover:shadow-black/30"
      >
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-xs tracking-wide text-ink/60">
            {dateFormatter.format(entry.createdAt)}
          </span>
          {entry.moodLabel && (
            <span
              style={{ transform: `rotate(${tilt}deg)` }}
              className="rounded border border-ink/20 bg-ember/15 px-2 py-0.5 font-mono text-[11px] tracking-wide text-ink uppercase"
            >
              {entry.moodLabel}
            </span>
          )}
          {entry.analysisStatus === "pending" && (
            <span className="font-mono text-[11px] text-ink/50">분석 중…</span>
          )}
          {entry.analysisStatus === "failed" && (
            <span className="font-mono text-[11px] text-red-700">분석 실패</span>
          )}
        </div>
        <p className="mt-3 line-clamp-2 text-ink/90">{preview}</p>
      </Link>
    </motion.div>
  );
}

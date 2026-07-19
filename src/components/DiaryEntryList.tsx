"use client";

import { motion, useReducedMotion } from "motion/react";
import type { DiaryEntry } from "@prisma/client";
import { DiaryEntryCard } from "@/components/DiaryEntryCard";

export function DiaryEntryList({ entries }: { entries: DiaryEntry[] }) {
  const reduceMotion = useReducedMotion();

  if (entries.length === 0) {
    return (
      <p className="paper-surface rounded-xl p-6 text-center text-ink/70">
        아직 쓴 일기가 없어요. 오늘 하루는 어땠나요?
      </p>
    );
  }

  const containerVariants = {
    hidden: {},
    show: { transition: { staggerChildren: reduceMotion ? 0 : 0.06 } },
  };

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={containerVariants}
      className="flex flex-col gap-4"
    >
      {entries.map((entry) => (
        <DiaryEntryCard key={entry.id} entry={entry} />
      ))}
    </motion.div>
  );
}

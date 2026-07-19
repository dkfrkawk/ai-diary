"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

type Status = "pending" | "done" | "failed";

type Props = {
  entryId: string;
  initialStatus: string;
  initialMoodLabel: string | null;
  initialSummary: string | null;
  initialEncouragement: string | null;
};

export function AiFeedbackPanel({
  entryId,
  initialStatus,
  initialMoodLabel,
  initialSummary,
  initialEncouragement,
}: Props) {
  const [status, setStatus] = useState<Status>(initialStatus as Status);
  const [moodLabel, setMoodLabel] = useState(initialMoodLabel);
  const [summary, setSummary] = useState(initialSummary);
  const [encouragement, setEncouragement] = useState(initialEncouragement);
  const [error, setError] = useState<string | null>(null);
  const reduceMotion = useReducedMotion();
  const triggeredRef = useRef(false);

  const runAnalysis = useCallback(async () => {
    setStatus("pending");
    setError(null);
    try {
      const res = await fetch(`/api/entries/${entryId}/analyze`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "분석에 실패했어요.");
      }
      setMoodLabel(data.entry.moodLabel);
      setSummary(data.entry.aiSummary);
      setEncouragement(data.entry.aiEncouragement);
      setStatus("done");
    } catch (err) {
      setStatus("failed");
      setError(err instanceof Error ? err.message : "분석에 실패했어요.");
    }
  }, [entryId]);

  useEffect(() => {
    if (initialStatus === "pending" && !triggeredRef.current) {
      triggeredRef.current = true;
      runAnalysis();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (status === "pending") {
    return (
      <div className="paper-surface rounded-2xl p-8 text-center shadow-2xl shadow-black/40">
        <p className="font-mono text-sm tracking-wide text-ink/60">
          AI가 읽고 있어요…
        </p>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div className="paper-surface rounded-2xl p-8 text-center shadow-2xl shadow-black/40">
        <p className="text-ink/80">{error ?? "분석에 실패했어요."}</p>
        <motion.button
          type="button"
          onClick={runAnalysis}
          whileHover={{ boxShadow: "0 0 24px var(--ember)" }}
          whileTap={{ scale: 0.97 }}
          className="mt-4 rounded-full bg-ember px-6 py-2 font-medium text-ink"
        >
          다시 시도하기
        </motion.button>
      </div>
    );
  }

  // status === "done" — 시그니처 모먼트: 글로우 → 무드 배지 도장 → 텍스트 줄 스태거
  const textVariants = reduceMotion
    ? { hidden: { opacity: 0 }, show: { opacity: 1, transition: { duration: 0.15 } } }
    : { hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } };

  const containerVariants = {
    hidden: {},
    show: { transition: { staggerChildren: reduceMotion ? 0 : 0.09 } },
  };

  return (
    <div className="relative">
      {!reduceMotion && (
        <motion.div
          aria-hidden
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="pointer-events-none absolute -inset-6 -z-10 rounded-3xl blur-2xl"
          style={{
            background:
              "radial-gradient(circle, color-mix(in srgb, var(--ember) 30%, transparent) 0%, transparent 70%)",
          }}
        />
      )}
      <motion.div
        initial="hidden"
        animate="show"
        variants={containerVariants}
        className="paper-surface relative rounded-2xl p-8 shadow-2xl shadow-black/40"
      >
        {moodLabel && (
          <motion.span
            initial={
              reduceMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 1.15, rotate: -3 }
            }
            animate={
              reduceMotion
                ? { opacity: 1 }
                : { opacity: 1, scale: 1, rotate: -1 }
            }
            transition={
              reduceMotion
                ? { duration: 0.15 }
                : { type: "spring", bounce: 0.5, duration: 0.25 }
            }
            className="inline-block rounded border border-ink/20 bg-ember/15 px-3 py-1 font-mono text-xs tracking-wide text-ink uppercase"
          >
            {moodLabel}
          </motion.span>
        )}
        <motion.p
          variants={textVariants}
          className="mt-5 leading-relaxed text-ink/90"
        >
          {summary}
        </motion.p>
        <motion.p
          variants={textVariants}
          className="mt-4 font-display text-lg leading-relaxed text-ink"
        >
          {encouragement}
        </motion.p>
      </motion.div>
    </div>
  );
}

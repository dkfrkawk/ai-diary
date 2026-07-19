"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { motion } from "motion/react";
import { createDiaryEntry } from "@/lib/actions/diary";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <motion.button
      type="submit"
      disabled={pending}
      whileHover={{ boxShadow: "0 0 24px var(--ember)" }}
      whileTap={{ scale: 0.97 }}
      className="mt-4 rounded-full bg-ember px-6 py-2.5 font-medium text-ink transition disabled:opacity-60"
    >
      {pending ? "저장 중…" : "저장하기"}
    </motion.button>
  );
}

export default function NewDiaryEntryPage() {
  const [state, formAction] = useActionState(createDiaryEntry, undefined);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 items-start px-6 py-12">
      <form
        action={formAction}
        className="paper-surface glow-on-focus w-full rounded-2xl p-8 shadow-2xl shadow-black/40"
      >
        <h1 className="font-display text-2xl font-medium text-ink">
          오늘 하루, 어떠셨어요?
        </h1>
        <textarea
          name="content"
          required
          rows={10}
          placeholder="오늘 있었던 일, 느낀 감정을 편하게 적어보세요."
          className="mt-6 w-full resize-none rounded-lg border border-ink/15 bg-white/60 p-4 leading-relaxed text-ink focus:outline-none"
        />
        {state?.error && <p className="mt-2 text-sm text-red-700">{state.error}</p>}
        <SubmitButton />
      </form>
    </div>
  );
}

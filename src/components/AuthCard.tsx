"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

export function AuthCard({
  title,
  children,
  footer,
}: {
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex flex-1 items-center justify-center px-6 py-16">
      <motion.div
        aria-hidden
        initial={{ opacity: 0, scale: 0.85 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="pointer-events-none absolute h-80 w-80 rounded-full blur-3xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--ember) 35%, transparent) 0%, transparent 70%)",
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        className="paper-surface relative w-full max-w-sm rounded-2xl p-8 shadow-2xl shadow-black/40"
      >
        <h1 className="font-display text-2xl font-medium text-ink">{title}</h1>
        <div className="mt-6">{children}</div>
        {footer && <div className="mt-6 text-sm text-ink/70">{footer}</div>}
      </motion.div>
    </div>
  );
}

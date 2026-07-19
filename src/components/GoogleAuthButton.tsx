"use client";

import { motion } from "motion/react";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-4 w-4" aria-hidden>
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20.4H24v7.2h11.3C33.7 32 29.3 35 24 35c-6.1 0-11-4.9-11-11s4.9-11 11-11c2.8 0 5.3 1 7.2 2.7l5.1-5.1C33.2 7.9 28.8 6 24 6 13.5 6 5 14.5 5 25s8.5 19 19 19 19-8.5 19-19c0-1.3-.1-2.3-.4-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.9 14.7l5.9 4.3C14.4 15.6 18.8 13 24 13c2.8 0 5.3 1 7.2 2.7l5.1-5.1C33.2 7.9 28.8 6 24 6c-7.6 0-14.2 4.3-17.1 10.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-1.9 13.4-5.1l-6.2-5.2C29.2 35.4 26.7 36 24 36c-5.3 0-9.7-3-11.3-7.3l-6.2 4.8C9.7 39.7 16.3 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20.4H24v7.2h11.3c-.8 2.3-2.3 4.2-4.2 5.6l6.2 5.2C40.5 35.9 44 30.8 44 25c0-1.3-.1-2.3-.4-4.5z"
      />
    </svg>
  );
}

export function GoogleAuthButton() {
  return (
    <motion.a
      href="/api/auth/google"
      whileHover={{
        boxShadow: "0 0 16px color-mix(in srgb, var(--ink) 15%, transparent)",
      }}
      whileTap={{ scale: 0.97 }}
      className="flex items-center justify-center gap-2 rounded-full border border-ink/15 bg-white/60 py-2.5 font-medium text-ink transition"
    >
      <GoogleIcon />
      Google로 계속하기
    </motion.a>
  );
}

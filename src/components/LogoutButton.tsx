"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { motion } from "motion/react";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  return (
    <motion.button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      whileHover={{ boxShadow: "0 0 16px var(--ember)" }}
      whileTap={{ scale: 0.97 }}
      className="rounded-full border border-dusk-line px-3 py-1.5 font-mono text-xs tracking-wide text-paper/70 uppercase transition-colors hover:border-ember hover:text-ember disabled:opacity-50"
    >
      {pending ? "로그아웃 중…" : "로그아웃"}
    </motion.button>
  );
}

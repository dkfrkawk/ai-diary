"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { AuthCard } from "@/components/AuthCard";
import { GoogleAuthButton } from "@/components/GoogleAuthButton";
import { OAuthErrorBanner } from "@/components/OAuthErrorBanner";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });

    if (res.ok) {
      router.push("/diary");
      router.refresh();
      return;
    }

    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "가입에 실패했어요.");
    setPending(false);
  }

  return (
    <AuthCard
      title="저녁의 편지, 시작하기"
      footer={
        <>
          이미 계정이 있으신가요?{" "}
          <a href="/login" className="text-ember hover:underline">
            로그인
          </a>
        </>
      }
    >
      <OAuthErrorBanner />
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-xs tracking-wide text-ink/60 uppercase">
            이메일
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="rounded-lg border border-ink/15 bg-white/60 px-3 py-2 text-ink transition focus:border-ember focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-xs tracking-wide text-ink/60 uppercase">
            비밀번호 (8자 이상)
          </span>
          <input
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="rounded-lg border border-ink/15 bg-white/60 px-3 py-2 text-ink transition focus:border-ember focus:outline-none"
          />
        </label>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <motion.button
          type="submit"
          disabled={pending}
          whileHover={{ boxShadow: "0 0 24px var(--ember)" }}
          whileTap={{ scale: 0.97 }}
          className="mt-2 rounded-full bg-ember py-2.5 font-medium text-ink transition disabled:opacity-60"
        >
          {pending ? "가입 중…" : "가입하기"}
        </motion.button>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-ink/40">
        <div className="h-px flex-1 bg-ink/15" />
        또는
        <div className="h-px flex-1 bg-ink/15" />
      </div>
      <GoogleAuthButton />
    </AuthCard>
  );
}

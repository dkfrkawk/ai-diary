import type { Metadata } from "next";
import { MotionConfig } from "motion/react";
import { display, body, mono } from "@/lib/fonts";
import { getSession } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
import "./globals.css";

export const metadata: Metadata = {
  title: "저녁의 편지 — AI가 건네는 위로",
  description: "일기를 쓰면 AI가 조용히 읽고, 위로와 응원을 건네줍니다.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await getSession();

  return (
    <html
      lang="ko"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-dusk font-body text-paper">
        <MotionConfig reducedMotion="user">
          <header className="border-b border-dusk-line">
            <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
              <a
                href={session ? "/diary" : "/"}
                className="font-display text-lg font-medium text-paper"
              >
                저녁의 편지
              </a>
              {session ? (
                <LogoutButton />
              ) : (
                <nav className="flex items-center gap-4 font-mono text-xs tracking-wide uppercase">
                  <a href="/login" className="text-paper/70 transition hover:text-ember">
                    로그인
                  </a>
                  <a
                    href="/signup"
                    className="rounded-full bg-ember px-4 py-1.5 text-ink transition hover:brightness-110"
                  >
                    시작하기
                  </a>
                </nav>
              )}
            </div>
          </header>
          <main className="flex flex-1 flex-col">{children}</main>
        </MotionConfig>
      </body>
    </html>
  );
}

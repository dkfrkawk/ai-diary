"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

const ERROR_MESSAGES: Record<string, string> = {
  google_failed: "구글 로그인에 실패했어요. 다시 시도해 주세요.",
  google_email_taken:
    "이미 이메일/비밀번호로 가입된 계정이에요. 이메일로 로그인해 주세요.",
};

function OAuthErrorMessage() {
  const error = useSearchParams().get("error");
  if (!error) return null;
  return (
    <p className="text-sm text-red-700">
      {ERROR_MESSAGES[error] ?? "로그인 중 문제가 발생했어요."}
    </p>
  );
}

/** ?error= 쿼리 파라미터를 읽어 구글 로그인 실패 메시지를 보여준다. */
export function OAuthErrorBanner() {
  return (
    <Suspense fallback={null}>
      <OAuthErrorMessage />
    </Suspense>
  );
}

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME } from "@/lib/session";

const PROTECTED_PREFIX = "/diary";

/**
 * 낙관적 인증 체크: 세션 쿠키 존재 여부만 확인한다 (JWT 서명 검증은 하지 않음).
 * 실제 서명 검증은 각 보호된 페이지에서 getSession()으로 한 번 더 수행한다.
 */
export function proxy(request: NextRequest) {
  const hasSessionCookie = request.cookies.has(SESSION_COOKIE_NAME);
  const { pathname } = request.nextUrl;

  if (pathname.startsWith(PROTECTED_PREFIX) && !hasSessionCookie) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/diary/:path*"],
};

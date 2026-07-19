import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { generateCodeVerifier, generateState } from "arctic";
import {
  GOOGLE_OAUTH_COOKIE_MAX_AGE_SECONDS,
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  getGoogleClient,
} from "@/lib/google-auth";

export async function GET(request: NextRequest) {
  const redirectURI = new URL("/api/auth/google/callback", request.url).toString();
  const google = getGoogleClient(redirectURI);

  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const authorizationURL = google.createAuthorizationURL(state, codeVerifier, [
    "openid",
    "email",
  ]);

  const response = NextResponse.redirect(authorizationURL);
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: GOOGLE_OAUTH_COOKIE_MAX_AGE_SECONDS,
  };
  response.cookies.set(GOOGLE_STATE_COOKIE, state, cookieOptions);
  response.cookies.set(GOOGLE_VERIFIER_COOKIE, codeVerifier, cookieOptions);
  return response;
}

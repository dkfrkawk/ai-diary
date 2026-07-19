import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { OAuth2RequestError, decodeIdToken } from "arctic";
import { loginWithGoogle } from "@/lib/auth";
import {
  GOOGLE_STATE_COOKIE,
  GOOGLE_VERIFIER_COOKIE,
  getGoogleClient,
  parseGoogleIdTokenClaims,
} from "@/lib/google-auth";

function redirectWithError(request: NextRequest, error: string) {
  const url = new URL("/login", request.url);
  url.searchParams.set("error", error);
  const response = NextResponse.redirect(url);
  response.cookies.delete(GOOGLE_STATE_COOKIE);
  response.cookies.delete(GOOGLE_VERIFIER_COOKIE);
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const storedState = request.cookies.get(GOOGLE_STATE_COOKIE)?.value;
  const storedVerifier = request.cookies.get(GOOGLE_VERIFIER_COOKIE)?.value;

  if (!code || !state || !storedState || !storedVerifier || state !== storedState) {
    return redirectWithError(request, "google_failed");
  }

  const redirectURI = new URL("/api/auth/google/callback", request.url).toString();
  const google = getGoogleClient(redirectURI);

  let idToken: string;
  try {
    const tokens = await google.validateAuthorizationCode(code, storedVerifier);
    idToken = tokens.idToken();
  } catch (error) {
    if (error instanceof OAuth2RequestError) {
      return redirectWithError(request, "google_failed");
    }
    throw error;
  }

  const claims = parseGoogleIdTokenClaims(decodeIdToken(idToken));
  if (!claims || !claims.email_verified) {
    return redirectWithError(request, "google_failed");
  }

  const result = await loginWithGoogle({ googleId: claims.sub, email: claims.email });
  if (!result.success) {
    return redirectWithError(request, "google_email_taken");
  }

  const response = NextResponse.redirect(new URL("/diary", request.url));
  response.cookies.delete(GOOGLE_STATE_COOKIE);
  response.cookies.delete(GOOGLE_VERIFIER_COOKIE);
  return response;
}

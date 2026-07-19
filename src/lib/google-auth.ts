import "server-only";

import { Google } from "arctic";

export const GOOGLE_STATE_COOKIE = "google_oauth_state";
export const GOOGLE_VERIFIER_COOKIE = "google_oauth_verifier";
export const GOOGLE_OAUTH_COOKIE_MAX_AGE_SECONDS = 60 * 10; // 10분

export function getGoogleClient(redirectURI: string): Google {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET 환경 변수가 설정되지 않았습니다. .env.example을 참고하세요.",
    );
  }
  return new Google(clientId, clientSecret, redirectURI);
}

export type GoogleIdTokenClaims = {
  sub: string;
  email: string;
  email_verified: boolean;
};

export function parseGoogleIdTokenClaims(claims: object): GoogleIdTokenClaims | null {
  const { sub, email, email_verified } = claims as Record<string, unknown>;
  if (typeof sub !== "string" || typeof email !== "string") return null;
  return { sub, email, email_verified: email_verified === true };
}

import "server-only";

import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/session";

const CredentialsSchema = z.object({
  email: z.email("올바른 이메일 주소를 입력해 주세요.").trim(),
  password: z.string().min(8, "비밀번호는 8자 이상이어야 해요."),
});

export type AuthResult = { success: true } | { success: false; error: string };

export async function signup(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const parsed = CredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요.",
    };
  }
  const { email, password } = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.passwordHash === null) {
      return {
        success: false,
        error: "이미 구글로 가입된 이메일이에요. 구글로 로그인해 주세요.",
      };
    }
    return { success: false, error: "이미 가입된 이메일이에요." };
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({ data: { email, passwordHash } });

  await createSession(user.id);
  return { success: true };
}

export async function login(input: {
  email: string;
  password: string;
}): Promise<AuthResult> {
  const parsed = CredentialsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "이메일과 비밀번호를 확인해 주세요." };
  }
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return { success: false, error: "이메일 또는 비밀번호가 올바르지 않아요." };
  }
  if (user.passwordHash === null) {
    return {
      success: false,
      error: "구글로 가입된 계정이에요. 구글로 로그인해 주세요.",
    };
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return { success: false, error: "이메일 또는 비밀번호가 올바르지 않아요." };
  }

  await createSession(user.id);
  return { success: true };
}

export type GoogleAuthResult =
  | { success: true }
  | { success: false; reason: "email_taken" };

/**
 * 구글 계정으로 로그인/가입한다. 이미 이메일/비밀번호로 가입된 이메일이면
 * 자동으로 연동하지 않고 에러를 반환한다(계정 소유권을 구글이 대신 증명해준 것으로 신뢰하지 않음).
 */
export async function loginWithGoogle(input: {
  googleId: string;
  email: string;
}): Promise<GoogleAuthResult> {
  const existingByGoogleId = await prisma.user.findUnique({
    where: { googleId: input.googleId },
  });
  if (existingByGoogleId) {
    await createSession(existingByGoogleId.id);
    return { success: true };
  }

  const existingByEmail = await prisma.user.findUnique({
    where: { email: input.email },
  });
  if (existingByEmail) {
    return { success: false, reason: "email_taken" };
  }

  const user = await prisma.user.create({
    data: { email: input.email, googleId: input.googleId },
  });
  await createSession(user.id);
  return { success: true };
}

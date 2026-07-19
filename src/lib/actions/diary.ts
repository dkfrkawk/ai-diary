"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

const ContentSchema = z
  .string()
  .trim()
  .min(1, "내용을 입력해 주세요.")
  .max(10000, "일기가 너무 길어요. 10,000자 이내로 적어 주세요.");

export type CreateEntryState = { error?: string } | undefined;

export async function createDiaryEntry(
  _prevState: CreateEntryState,
  formData: FormData,
): Promise<CreateEntryState> {
  const session = await getSession();
  if (!session) redirect("/login");

  const parsed = ContentSchema.safeParse(formData.get("content"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "내용을 확인해 주세요." };
  }

  const entry = await prisma.diaryEntry.create({
    data: { userId: session.userId, content: parsed.data },
  });

  redirect(`/diary/${entry.id}`);
}

export async function getDiaryEntries() {
  const session = await getSession();
  if (!session) redirect("/login");

  return prisma.diaryEntry.findMany({
    where: { userId: session.userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function getDiaryEntry(id: string) {
  const session = await getSession();
  if (!session) redirect("/login");

  const entry = await prisma.diaryEntry.findUnique({ where: { id } });
  if (!entry || entry.userId !== session.userId) {
    return null;
  }
  return entry;
}

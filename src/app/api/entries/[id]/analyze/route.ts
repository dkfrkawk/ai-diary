import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { analyzeDiaryEntry } from "@/lib/ai/analyze";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "로그인이 필요해요." }, { status: 401 });
  }

  const { id } = await params;

  const entry = await prisma.diaryEntry.findUnique({ where: { id } });
  if (!entry || entry.userId !== session.userId) {
    return NextResponse.json({ error: "일기를 찾을 수 없어요." }, { status: 404 });
  }

  try {
    const analysis = await analyzeDiaryEntry(entry.content);
    const updated = await prisma.diaryEntry.update({
      where: { id },
      data: {
        moodLabel: analysis.moodLabel,
        aiSummary: analysis.summary,
        aiEncouragement: analysis.encouragement,
        analysisStatus: "done",
        analyzedAt: new Date(),
      },
    });
    return NextResponse.json({ success: true, entry: updated });
  } catch (error) {
    console.error("AI 분석 실패:", error);
    await prisma.diaryEntry.update({
      where: { id },
      data: { analysisStatus: "failed" },
    });
    return NextResponse.json(
      { error: "분석에 실패했어요. 다시 시도해 주세요." },
      { status: 502 },
    );
  }
}

import "server-only";

import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export type DiaryAnalysis = {
  moodLabel: string;
  summary: string;
  encouragement: string;
};

const SYSTEM_PROMPT = `당신은 사용자의 일기를 읽고 공감하며 위로와 응원을 건네는 다정한 상담자입니다.
비난하거나 훈계하지 말고, 사용자의 감정을 있는 그대로 인정한 뒤 따뜻한 응원을 전하세요.
의학적/심리치료적 진단은 절대 내리지 마세요.`;

export async function analyzeDiaryEntry(content: string): Promise<DiaryAnalysis> {
  const response = await client.messages.create({
    model: "claude-opus-4-8",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content }],
    output_config: {
      format: {
        type: "json_schema",
        schema: {
          type: "object",
          properties: {
            mood_label: {
              type: "string",
              description:
                "일기에서 느껴지는 감정을 한 단어로 (예: 지침, 뿌듯함, 불안)",
            },
            summary: {
              type: "string",
              description: "사용자의 하루를 한두 문장으로 공감하며 요약",
            },
            encouragement: {
              type: "string",
              description: "따뜻한 위로와 응원의 메시지, 2~4문장",
            },
          },
          required: ["mood_label", "summary", "encouragement"],
          additionalProperties: false,
        },
      },
    },
  });

  if (response.stop_reason === "refusal") {
    throw new Error("AI가 이 내용에 대한 분석을 만들 수 없었어요.");
  }

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("AI 응답에서 텍스트를 찾을 수 없어요.");
  }

  const parsed = JSON.parse(textBlock.text) as {
    mood_label: string;
    summary: string;
    encouragement: string;
  };

  return {
    moodLabel: parsed.mood_label,
    summary: parsed.summary,
    encouragement: parsed.encouragement,
  };
}

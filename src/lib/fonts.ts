import { Hahmlet, Gowun_Dodum, IBM_Plex_Mono } from "next/font/google";

// Display — 제목, 로고, 무드 라벨 헤드라인. 옛 활판 인쇄 모티프의 국문 세리프.
export const display = Hahmlet({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-display",
});

// Body — 일기 본문, AI 응원 메시지. 저대비·라운드 계열의 가독성 최적화 서체.
export const body = Gowun_Dodum({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-body",
});

// Utility — 날짜, 글자 수, 무드 배지 등 짧은 데이터 라벨. "도장 찍힌 기록부" 대비 효과.
export const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

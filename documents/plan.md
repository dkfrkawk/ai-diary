# AI 위로 일기장 — 구현 계획

## Context

사용자가 일기를 작성하면 AI(Claude API)가 내용을 분석하여 위로와 응원 메시지를 돌려주는
풀스택 웹 서비스. 여러 사용자가 각자 계정으로 로그인해 자신의 일기만 보고 쓸 수 있어야 한다.

확정된 기술 스택:
- **프레임워크**: Next.js (App Router) 풀스택 — 프론트엔드(React)와 백엔드(Route Handlers/Server Actions)를 한 프로젝트에서 처리
- **DB**: PostgreSQL
- **인증**: 이메일/비밀번호 로그인 (멀티유저)
- **AI**: Claude API (Anthropic), 모델 `claude-opus-4-8`

`C:\workspace\ai-diary`에는 이미 `create-next-app`으로 생성된 기본 스캐폴드가 있음
(Next.js 16, React 19, Tailwind 4, App Router, `src/app/{layout.tsx,page.tsx,globals.css}`).
이 계획은 그 위에 DB, 인증, 일기 CRUD, AI 분석을 쌓아 올리는 순서로 작성한다.

---

## 1. 추가 의존성

```bash
npm install prisma @prisma/client
npm install bcryptjs
npm install jose            # JWT 세션 토큰 서명/검증 (edge-safe)
npm install zod
npm install @anthropic-ai/sdk
npm install motion          # 스태거 리빌·마이크로 인터랙션 (섹션 7 참고)
npm install -D @types/bcryptjs
```

- **ORM**: Prisma — Postgres 스키마 관리와 타입 안전 쿼리에 가장 익숙하고 문서가 풍부함.
- **인증**: `next-auth` 대신 **커스텀 쿠키+JWT 세션**을 사용한다. 이유: 이메일/비밀번호 로그인만
  필요한 소규모 개인 프로젝트에서 next-auth(Auth.js)는 어댑터/프로바이더 설정 오버헤드가 크고,
  커스텀 방식이 코드량도 적고 동작을 이해하기 쉽다. `jose`로 JWT를 서명해 httpOnly 쿠키에 저장.
- **비밀번호 해싱**: `bcryptjs` (순수 JS 구현이라 네이티브 빌드 이슈 없음).
- **유효성 검사**: `zod`로 폼/서버 액션 입력 검증.
- **AI**: `@anthropic-ai/sdk` — `client.messages.create`로 구조화된 출력(JSON schema) 사용.
- **모션**: `motion` (Framer Motion 후신, `import { motion } from "motion/react"`) — 목록 스태거 리빌,
  AI 피드백 패널의 램프-글로우 등장, 버튼/카드 마이크로 인터랙션에 사용. 순수 CSS `@keyframes`보다
  `staggerChildren`/`whileHover`/`whileTap`/`AnimatePresence`를 선언적으로 다룰 수 있어 이 정도
  복잡도의 인터랙션에는 이쪽이 코드량이 더 적다. 상세 스펙은 섹션 7 참고.

---

## 2. 데이터베이스 스키마 (`prisma/schema.prisma`)

```prisma
model User {
  id           String       @id @default(cuid())
  email        String       @unique
  passwordHash String
  createdAt    DateTime     @default(now())
  entries      DiaryEntry[]
}

model DiaryEntry {
  id          String    @id @default(cuid())
  userId      String
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  content     String
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt

  // AI 분석 결과 — 별도 테이블이 아니라 DiaryEntry의 nullable 필드로 저장한다.
  // 이유: 항목당 분석은 정확히 0개 또는 1개(재시도 시 덮어씀)이고, 조인 없이 목록/상세를
  // 한 번의 쿼리로 가져올 수 있어 단순함. 분석 이력을 여러 개 보관할 필요가 생기면
  // 그때 AiAnalysis 별도 테이블로 분리(마이그레이션)하면 된다.
  moodLabel       String?   // 예: "지침", "뿌듯함", "불안"
  aiSummary       String?   // AI가 요약한 감정 상태 한두 문장
  aiEncouragement String?   // 위로/응원 메시지 본문
  analysisStatus  String    @default("pending") // pending | done | failed
  analyzedAt      DateTime?

  @@index([userId, createdAt])
}
```

`analysisStatus`로 "저장은 됐지만 AI 분석이 실패/대기 중"인 상태를 UI에서 구분해 재시도 버튼을 노출한다.

---

## 3. 인증 흐름

파일: `src/lib/auth.ts`, `src/lib/session.ts`

- **회원가입** (`POST /api/auth/signup` 또는 서버 액션): email/password 받아 zod 검증 →
  이메일 중복 체크 → `bcrypt.hash(password, 10)` → `User` 생성 → 로그인 처리와 동일하게 세션 발급.
- **로그인** (`POST /api/auth/login`): email로 User 조회 → `bcrypt.compare` → 성공 시
  `jose`로 `{ userId }` 페이로드 JWT 서명 (만료 7일) → `Set-Cookie: session=<jwt>; httpOnly; sameSite=lax; secure(prod)`.
- **세션 조회**: `src/lib/session.ts`의 `getSession()`이 쿠키를 읽어 JWT 검증 후 `{ userId }` 반환,
  실패 시 `null`. 서버 컴포넌트/서버 액션/Route Handler 어디서나 재사용.
- **로그아웃**: 쿠키 삭제 route handler.
- **보호 라우트**: `/diary/*` 페이지는 서버 컴포넌트 최상단에서 `getSession()`이 `null`이면
  `redirect('/login')`.
- 미들웨어(`src/middleware.ts`)로 `/diary` 하위 경로 접근 시 세션 쿠키 존재 여부만 빠르게 체크해
  미인증 사용자를 `/login`으로 리다이렉트 (실제 JWT 검증은 각 페이지에서 한 번 더 수행).

---

## 4. 핵심 플로우

1. 사용자가 `/diary/new`에서 일기 내용을 작성하고 제출.
2. 서버 액션 `createDiaryEntry(content)`가 실행:
   a. 세션에서 `userId` 확인.
   b. `DiaryEntry`를 `analysisStatus: "pending"`으로 즉시 저장 (AI 호출 실패와 무관하게 일기는 항상 저장됨).
   c. 저장된 entry의 id로 리다이렉트: `/diary/[id]`.
3. `/diary/[id]` 페이지가 렌더링되면서, `analysisStatus === "pending"`이면 클라이언트에서
   `POST /api/entries/[id]/analyze`를 트리거(자동 1회 호출) → 로딩 상태("AI가 읽고 있어요...") 표시.
4. `/api/entries/[id]/analyze` Route Handler:
   a. entry 소유자 확인 (`userId` 일치).
   b. Claude API 호출 (아래 7번 섹션 참고).
   c. 성공 시 `moodLabel`, `aiSummary`, `aiEncouragement`, `analysisStatus: "done"`, `analyzedAt` 업데이트.
   d. 실패 시 `analysisStatus: "failed"`로 업데이트하고 에러를 로그, 사용자에게는 "분석에 실패했어요.
      다시 시도해 주세요" + 재시도 버튼 노출.
5. `/diary` 목록 페이지: 사용자의 모든 entry를 최신순으로 표시, 각 카드에 날짜/내용 미리보기 +
   `moodLabel` 배지(있으면).

---

## 5. API 라우트 / 서버 액션 구조

| 경로 | 종류 | 설명 |
|---|---|---|
| `src/app/api/auth/signup/route.ts` | Route Handler (POST) | 회원가입 |
| `src/app/api/auth/login/route.ts` | Route Handler (POST) | 로그인 |
| `src/app/api/auth/logout/route.ts` | Route Handler (POST) | 로그아웃(쿠키 삭제) |
| `src/lib/actions/diary.ts` → `createDiaryEntry` | Server Action | 일기 생성 |
| `src/lib/actions/diary.ts` → `getDiaryEntries` / `getDiaryEntry` | Server Action / 직접 쿼리 | 목록/상세 조회 (소유자 검증 포함) |
| `src/app/api/entries/[id]/analyze/route.ts` | Route Handler (POST) | Claude 호출 + 분석 결과 저장, 재시도 가능하도록 idempotent하게 설계 |

서버 액션과 Route Handler를 섞어 쓰는 이유: 폼 제출(생성)은 서버 액션이 자연스럽고,
분석 트리거는 클라이언트에서 `fetch`로 명시적으로 호출(로딩 스피너 제어)하기 위해 Route Handler로 분리.

---

## 6. 페이지/컴포넌트

- `src/app/login/page.tsx` — 로그인 폼
- `src/app/signup/page.tsx` — 회원가입 폼
- `src/app/diary/page.tsx` — 일기 목록 (서버 컴포넌트, 세션 필요)
- `src/app/diary/new/page.tsx` — 새 일기 작성 폼 (클라이언트 컴포넌트, textarea + 제출 버튼)
- `src/app/diary/[id]/page.tsx` — 일기 상세 + AI 피드백 표시/재시도 UI
- `src/components/DiaryEntryCard.tsx` — 목록 카드
- `src/components/AiFeedbackPanel.tsx` — 분석 상태(pending/done/failed)에 따라 로딩/결과/재시도 버튼 렌더링
- `src/components/LogoutButton.tsx`
- 레이아웃(`src/app/layout.tsx`)에 로그인 상태면 상단 네비(일기 목록 링크 + 로그아웃), 아니면 로그인/회원가입 링크.

구체적인 타이포그래피·컬러·모션 설계는 섹션 7 참고.

---

## 7. 비주얼 디자인 시스템 (frontend-design)

### 컨셉 — "저녁의 편지" (Evening Letter)

일기를 쓰는 행위를 "하루의 끝, 스탠드 불빛 아래 자신에게 쓰는 편지"로 은유한다. AI의 위로/응원은
그 편지에 대한 답장이 램프 불빛 아래 조용히 놓여 있는 것처럼 나타난다. 크림 배경 + 세리프 + 테라코타
(현재 AI 생성 디자인에서 가장 흔한 조합)나 다크 배경 + 네온 악센트 같은 기본값을 피하고,
"어두운 방 + 종이 카드 위 램프 불빛"이라는 톤을 이 서비스의 정서(위로, 안전한 공간, 밤의 고백)에
맞춰 의도적으로 선택했다.

### 컬러 토큰

| 이름 | HEX | 용도 |
|---|---|---|
| `--dusk` | `#181D27` | 전체 배경 (해 진 직후 방 안 같은 딥 네이비, 순수 블랙 아님) |
| `--dusk-line` | `#333B4B` | 다크 배경 위 구분선/테두리 (hairline) |
| `--paper` | `#F7EEDD` | 카드 표면 (일기 작성 영역, AI 피드백 패널) — 램프 아래 종이 |
| `--ink` | `#2A2118` | 종이 위 본문 텍스트 (순수 검정 대신 잉크빛 브라운-블랙) |
| `--ember` | `#E08A3C` | 주 악센트 — 램프 불빛, CTA 버튼, 포커스 글로우, 무드 라벨 기본색 |
| `--sage` | `#8FA98C` | 보조 악센트 — 긍정적인 감정 무드 배지, 성공/완료 상태 |

다크(`dusk`) 배경 위에 따뜻한 종이 카드(`paper`)를 띄우고, 그 위에 앰버 글로우(`ember`)를 얹는
3단 구조 자체가 시그니처 배색이다. 테라코타가 아니라 더 노란 기가 도는 골드 앰버를 선택해
"크림+테라코타" 기본값과는 색상환에서 확실히 떨어뜨렸다.

### 타이포그래피

시스템 폰트(Pretendard/Noto Sans 등 흔한 한글 웹폰트 포함) 대신, 서로 다른 역할에 캐릭터가
분명한 3종을 조합한다. 모두 Google Fonts에서 무료로 로드 가능.

| 역할 | 폰트 | 사용처 | 비고 |
|---|---|---|---|
| Display (제목) | **Hahmlet** | 로고/서비스명, 페이지 타이틀, AI 피드백의 무드 라벨 헤드라인 | 옛 한글 활판 인쇄에서 모티프를 가져온 국문 세리프. 잉크트랩 같은 디테일이 살아있어 "정갈한 손편지" 느낌을 주면서도 흔한 Noto Serif KR보다 개성이 뚜렷함. Latin도 지원해 영문 라벨과 자연스럽게 섞임. |
| Body (본문) | **Gowun Dodum** | 일기 작성 textarea, 일기 본문, AI 응원 메시지 본문 | 저대비·라운드 계열의 가독성 최적화 서체. 장문 글쓰기/읽기에 눈이 편하고, Hahmlet과 대비되면서도 같은 "따뜻한 손글씨" 계열이라 톤이 어긋나지 않음. |
| Utility (라벨/데이터) | **IBM Plex Mono** | 날짜/시각, 글자 수 카운터, 폼 라벨, 무드 배지 안의 짧은 영문 태그 | 손편지 같은 Display/Body와 의도적으로 대비되는 "도장 찍힌 기록부" 느낌의 모노스페이스. 다이어리 항목에 실제 도서관 대출 카드처럼 스탬프가 찍힌 듯한 구조적 대비를 만든다. |

```ts
// src/app/layout.tsx 또는 src/lib/fonts.ts
import { Hahmlet, Gowun_Dodum, IBM_Plex_Mono } from "next/font/google";

export const display = Hahmlet({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-display" });
export const body = Gowun_Dodum({ subsets: ["latin"], weight: "400", variable: "--font-body" });
export const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });
```

타입 스케일(모바일 기준, `clamp()`로 반응형):

| 레벨 | 크기 | 폰트 | 자간 |
|---|---|---|---|
| Hero 타이틀 (로그인/랜딩) | `clamp(2rem, 6vw, 3.25rem)` | Hahmlet 700 | -0.01em |
| 페이지 타이틀 (`/diary`, 무드 라벨) | `1.5rem` | Hahmlet 500 | 0 |
| 본문 | `1.0625rem` / line-height 1.75 | Gowun Dodum 400 | 0 |
| 유틸리티 라벨 (날짜, 글자수) | `0.75rem`, 대문자, 자간 `0.08em` | IBM Plex Mono 500 | 0.08em |

### 레이아웃 컨셉 (화면별)

**로그인/회원가입** — 어두운 배경 중앙에 종이 카드 한 장, 카드 뒤로 은은한 앰버 라디얼 글로우가
스탠드 불빛처럼 번짐.

```
┌──────────────── dusk bg ────────────────┐
│                                          │
│         ·  (soft ember radial glow)     │
│        ┌────────────────────┐           │
│        │   저녁의 편지        │ ← Hahmlet │
│        │  ────────────────  │           │
│        │  [ 이메일          ]│           │
│        │  [ 비밀번호        ]│           │
│        │   (  로그인  )      │ ← ember   │
│        └────────────────────┘           │
└──────────────────────────────────────────┘
```

**일기 목록 (`/diary`)** — 카드들이 편지 뭉치처럼 세로로 쌓이고, 페이지 진입 시 아래에서 위로
스태거 리빌. 각 카드 우상단에 IBM Plex Mono 무드 배지가 도장처럼 살짝 회전되어 찍혀 있음.

```
┌── dusk bg ──────────────────────────┐
│  저녁의 편지              (+ 새 일기) │
│  ┌──────────────────────┐ ↖ tilt 2° │
│  │ 2026.07.18   [지침]   │           │
│  │ 오늘은 유난히...        │           │
│  └──────────────────────┘           │
│  ┌──────────────────────┐ ↗ tilt -1°│
│  │ 2026.07.17   [뿌듯함]  │           │
│  │ 드디어 발표를...        │           │
│  └──────────────────────┘           │
└──────────────────────────────────────┘
```

**새 일기 작성 (`/diary/new`)** — 카드 하나, 크롬 최소화. 포커스 시 카드 테두리에 앰버 글로우가
번지며 "불빛 아래로 종이를 당겨오는" 느낌.

**일기 상세 (`/diary/[id]`)** — 위쪽엔 본문(Gowun Dodum), 아래쪽에 AI 피드백 패널이 시그니처
모먼트로 등장 (다음 항목 참고).

### 시그니처 요소 — "램프가 켜지는 답장"

`AiFeedbackPanel`이 `analysisStatus: "done"`으로 전환되는 순간의 연출:

1. 배경의 앰버 라디얼 글로우가 `opacity 0 → 1`, `scale 0.8 → 1`로 0.4s에 걸쳐 먼저 번짐 (`ease: "easeOut"`).
2. 무드 라벨 배지가 도장을 찍듯 `scale 1.15 → 1`, `rotate -3deg → -1deg`로 0.25s "쿵" 튕기며(`type: "spring", bounce: 0.5`) 등장.
3. 요약(`summary`)과 응원(`encouragement`) 문단이 **줄 단위 스태거**로 아래에서 위로 (`y: 12 → 0`, `opacity 0 → 1`, `staggerChildren: 0.09s`), 마치 누군가 천천히 편지를 읽어주는 속도로 나타남.

이 세 박자(글로우 → 도장 → 스태거 텍스트)가 이 서비스에서만 볼 수 있는 기억에 남는 순간이며,
다른 화면의 모션은 모두 이보다 조용하게 유지한다 (아래 참고).

### 마이크로 인터랙션 (그 외 화면)

| 요소 | 인터랙션 | `motion` 스펙 |
|---|---|---|
| 일기 목록 카드 | 페이지 로드 시 아래→위 스태거 리빌 | `variants`: `hidden:{opacity:0,y:16}` → `show:{opacity:1,y:0}`, 부모에 `staggerChildren:0.06` |
| 일기 목록 카드 | 호버 시 살짝 들어올려짐 + 그림자 진해짐 | `whileHover:{ y:-4, boxShadow:"..." }`, `transition:{duration:0.15}` |
| 주요 버튼(로그인/제출/재시도) | 호버 시 은은한 앰버 글로우 펄스, 클릭 시 눌림 | `whileHover:{ boxShadow:"0 0 24px var(--ember)" }`, `whileTap:{ scale:0.97 }` |
| 새 일기 textarea | 포커스 시 카드 테두리 글로우 확장 | CSS `:focus-within` + `transition: box-shadow 0.2s ease` (모션 라이브러리 불필요, 상태가 이진적이라 CSS로 충분) |
| 무드 배지 | 목록에서 등장 시 미세한 랜덤 tilt (-3°~2°) | 서버에서 entry id로 시드 고정 → 매 렌더 동일한 각도 (레이아웃 흔들림 방지) |

### 접근성 / 절제

- `prefers-reduced-motion: reduce`일 때: 스태거·글로우·스프링 애니메이션을 모두 `opacity` 페이드 0.15s로 대체 (motion의 `useReducedMotion()` 훅으로 분기).
- 모든 인터랙티브 요소에 `--ember` 기반의 뚜렷한 `:focus-visible` 아웃라인 유지 (글로우 이펙트가 포커스 링을 대체하지 않도록 별도 유지).
- 대비 확인: `--ink`(#2A2118) on `--paper`(#F7EEDD) ≈ 13:1, `--paper` on `--dusk` 텍스트는 사용하지 않고 항상 카드 위에서만 본문 텍스트를 렌더링해 대비를 보장.
- 시그니처 모션은 딱 한 곳(AI 피드백 등장)에만 힘을 주고, 나머지는 짧고 조용하게 — "장식이 하나 과하면 하나 뺀다"는 원칙 적용.

---

## 8. Claude API 호출 설계

파일: `src/lib/ai/analyze.ts`

```ts
const client = new Anthropic(); // ANTHROPIC_API_KEY 환경변수 사용

const response = await client.messages.create({
  model: "claude-opus-4-8",
  max_tokens: 1024,
  system: `당신은 사용자의 일기를 읽고 공감하며 위로와 응원을 건네는 다정한 상담자입니다.
비난하거나 훈계하지 말고, 사용자의 감정을 있는 그대로 인정한 뒤 따뜻한 응원을 전하세요.
의학적/심리치료적 진단은 절대 내리지 마세요.`,
  messages: [{ role: "user", content: diaryEntryText }],
  output_config: {
    format: {
      type: "json_schema",
      schema: {
        type: "object",
        properties: {
          mood_label: { type: "string", description: "일기에서 느껴지는 감정을 한 단어로 (예: 지침, 뿌듯함, 불안)" },
          summary: { type: "string", description: "사용자의 하루를 한두 문장으로 공감하며 요약" },
          encouragement: { type: "string", description: "따뜻한 위로와 응원의 메시지, 2~4문장" },
        },
        required: ["mood_label", "summary", "encouragement"],
        additionalProperties: false,
      },
    },
  },
});
```

- 응답의 첫 text 블록을 `JSON.parse`하여 `{ mood_label, summary, encouragement }` 획득 후 DB에 저장.
- 스트리밍은 필요 없음 (짧은 단발 분석 요청, `max_tokens: 1024`면 non-streaming으로 충분,
  SDK 타임아웃 이슈 없음).
- `stop_reason === "refusal"`인 경우: 극단적인 내용(자해/자살 언급 등)일 때 발생 가능 — 이 경우
  `analysisStatus: "failed"` 대신 별도 처리를 고려할 수 있으나, 1차 구현에서는 failed로 두고
  UI에 "죄송해요, 지금은 분석을 도와드리기 어려워요"로 표시. (추후 위기 상담 안내 문구 추가 검토 가능 — 별도 논의 필요)
- 에러(네트워크, rate limit 등)는 try/catch로 잡아 `analysisStatus: "failed"` 처리, 일기 저장 자체에는 영향 없음.

---

## 9. 환경 변수 (`.env`, `.env.example`)

PostgreSQL은 Supabase를 사용한다 (로컬 Docker Postgres 대신). Supabase 프로젝트의 Database 설정 페이지에서
두 종류의 연결 문자열을 받아 각각 다른 용도로 사용한다:

```
# 앱 런타임 — Supavisor Transaction Pooler, 포트 6543 (서버리스/다중 연결에 적합)
DATABASE_URL="postgresql://postgres.[project-ref]:[password]@aws-0-[region].pooler.supabase.com:6543/postgres?pgbouncer=true"
# Prisma CLI(migrate) 전용 — 풀러를 거치지 않는 direct 연결, 포트 5432
DIRECT_URL="postgresql://postgres:[password]@db.[project-ref].supabase.co:5432/postgres"

ANTHROPIC_API_KEY="sk-ant-..."
SESSION_SECRET="<openssl rand -base64 32 로 생성한 랜덤 문자열>"
```

**왜 두 개로 나누는가:** Prisma Migrate는 DDL 실행과 advisory lock을 사용하는데, 트랜잭션 모드 풀러(Supavisor/PgBouncer)는
이를 안정적으로 지원하지 않는다. 그래서 `prisma.config.ts`의 `datasource.url`은 `DIRECT_URL`을 가리키고,
`src/lib/prisma.ts`의 `PrismaPg` 어댑터(런타임 쿼리)는 `DATABASE_URL`(풀링된 연결)을 가리킨다.

Supabase SQL Editor로 마이그레이션을 직접 실행할 경우, "Row Level Security 없이 테이블 생성" 경고가 뜬다 —
이 앱은 Supabase Auth/PostgREST(anon·authenticated 키)를 전혀 쓰지 않고 Next.js 서버가 Prisma로만 접근하므로
**RLS를 켜서(Run and enable RLS) anon/authenticated 경로를 막아두는 쪽이 안전하다** (정책을 따로 만들 필요는 없음).

배포처는 아직 정해지지 않음 — Vercel + Supabase Postgres 조합이 무난한 선택이 될 것 (별도 논의 필요).

---

## 10. 구현 순서

1. **스캐폴딩 정리**: 위 의존성 설치, `.env`/`.env.example`/`docker-compose.yml` 생성, Tailwind 기본 확인.
2. **DB 스키마**: `prisma init`, `schema.prisma` 작성, `npx prisma migrate dev --name init`으로 로컬 DB에 적용, `src/lib/prisma.ts`에 싱글턴 PrismaClient 생성.
3. **인증**: `src/lib/session.ts`, `src/lib/auth.ts`, signup/login/logout route handler, 미들웨어, `/login`·`/signup` 페이지.
4. **일기 CRUD**: `createDiaryEntry` 서버 액션, `/diary`, `/diary/new`, `/diary/[id]` 페이지 (AI 부분은 아직 mock/skip).
5. **AI 연동**: `src/lib/ai/analyze.ts`, `/api/entries/[id]/analyze` route handler, `AiFeedbackPanel` 컴포넌트에서 자동 트리거 + 재시도 버튼.
6. **디자인 시스템 적용**: 섹션 7의 폰트(`src/lib/fonts.ts`)·컬러 토큰(Tailwind `theme.extend` 또는 CSS 변수)·`motion` variants 적용. 목록 스태거, AI 피드백 등장 모먼트, 버튼/카드 마이크로 인터랙션 구현.
7. **UI 다듬기**: 로딩/에러 상태, 반응형, `prefers-reduced-motion` 처리 확인.

---

## 11. 검증 방법

- `npm run dev`로 개발 서버 실행, `.env`의 `DATABASE_URL`/`DIRECT_URL`이 Supabase 프로젝트를 가리키는지 확인 후 `npm run db:migrate`(최초 1회) 또는 `npm run db:deploy`로 스키마 적용.
- 수동 E2E 플로우: 회원가입 → 로그아웃 → 로그인 → 새 일기 작성 → 제출 후 상세 페이지에서
  "AI가 읽고 있어요" 로딩 → 몇 초 후 mood label/요약/응원 메시지 표시 확인.
- 실패 케이스 확인: `ANTHROPIC_API_KEY`를 일부러 잘못된 값으로 설정 후 분석 시도 → 일기는 정상 저장되고
  "분석 실패, 재시도" UI가 뜨는지 확인 → 키를 복구하고 재시도 버튼으로 정상 분석되는지 확인.
- 다른 계정으로 로그인해 타인의 `/diary/[id]`에 직접 URL로 접근 시 403/리다이렉트되는지 확인 (소유자 검증).
- `npm run lint`, `npx tsc --noEmit`으로 타입/린트 통과 확인.
- 디자인 확인: `/diary` 목록 진입 시 카드 스태거 리빌이 자연스러운 타이밍으로 나타나는지, AI 피드백
  완료 시 "글로우 → 무드 배지 도장 → 텍스트 줄 스태거" 3박자가 의도한 순서/속도로 재생되는지 육안 확인.
  OS 설정에서 "동작 줄이기(reduce motion)"를 켠 상태로 재확인해 애니메이션이 단순 페이드로 대체되는지 확인.
  모바일 폭(375px)에서 카드/폰트 크기가 깨지지 않는지 확인.

---

## 미확정 사항 (추후 논의 필요)

- 최종 배포 위치 (Vercel/다른 호스팅 + Postgres 제공처)
- 자해/위기 관련 민감한 일기 내용에 대한 별도 안내 문구 여부

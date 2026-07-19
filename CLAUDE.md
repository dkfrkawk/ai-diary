# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev          # start dev server (Turbopack, http://localhost:3000)
npm run build         # production build
npm run start         # run production build
npm run lint          # eslint (flat config, eslint-config-next)
npx tsc --noEmit      # typecheck

npm run db:migrate    # prisma migrate dev — create/apply a migration against DIRECT_URL
npm run db:deploy     # prisma migrate deploy — apply existing migrations, no prompts
npx prisma generate   # regenerate client after schema changes (also runs on postinstall)
```

There is no test suite in this repo.

Required env vars (see `.env.example`): `DATABASE_URL`, `DIRECT_URL`, `ANTHROPIC_API_KEY`, `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Postgres is hosted on **Supabase** (no local/Docker Postgres) — `DATABASE_URL` is the Supavisor transaction-pooler connection (port 6543, `?pgbouncer=true`) used by the app at runtime; `DIRECT_URL` is the non-pooled connection (port 5432) used only by the Prisma CLI, since Migrate's advisory locks and DDL don't work reliably through a transaction-mode pooler.

## Architecture

Next.js 16 App Router, single full-stack app (no separate backend). See `documents/plan.md` for the original design doc (schema rationale, screen-by-screen layout, visual design system spec).

**Data model** (`prisma/schema.prisma`): `User` and `DiaryEntry` only. AI feedback is stored as nullable columns directly on `DiaryEntry` (`moodLabel`, `aiSummary`, `aiEncouragement`, `analysisStatus`, `analyzedAt`) rather than a separate table — a diary entry has at most one current analysis, so no join is needed to render list/detail views. `analysisStatus` is `"pending" | "done" | "failed"`.

**Prisma 7 driver adapter setup** — don't reintroduce the classic `datasource { url = env(...) }` pattern; it's rejected by this Prisma version. The connection is wired in two places, deliberately using *different* env vars:
- `prisma.config.ts` (repo root) supplies `DIRECT_URL` (non-pooled) to the Prisma CLI (`migrate`, `generate`) via `defineConfig` + `env()`; it imports `dotenv/config` itself since the CLI's config loader does not read `.env` automatically.
- `src/lib/prisma.ts` constructs the runtime client with `new PrismaClient({ adapter: new PrismaPg(process.env.DATABASE_URL!) })` — `DATABASE_URL` here is the pooled connection, via the `@prisma/adapter-pg` + `pg` driver adapter, not a bare `new PrismaClient()`.
- Don't merge these back into one URL — Supabase's transaction pooler doesn't support the advisory locks and prepared DDL that `prisma migrate` needs, which is why CLI and runtime intentionally point at different connections.

**Auth** is hand-rolled (no NextAuth/Auth.js), following the Next.js docs' stateless-JWT-cookie pattern:
- `src/lib/session.ts` — sign/verify the session JWT (`jose`), `createSession`/`deleteSession`/`getSession` (cookie-backed, `getSession` wrapped in React `cache()` to dedupe per request).
- `src/lib/auth.ts` — `signup`/`login` business logic: zod validation, bcrypt hashing, Prisma lookups, calls `createSession`.
- `src/app/api/auth/{signup,login,logout}/route.ts` — thin Route Handlers over the above, called via `fetch` from client-side forms (not Server Actions — see `login`/`signup` pages under `src/app/`).
- `src/proxy.ts` — Next 16 renamed `middleware.ts` to `proxy.ts` (`export function proxy`, not `middleware`). It only checks whether the session cookie *exists* for `/diary/*` (optimistic check); actual JWT verification happens per-page via `getSession()` + `redirect('/login')`, since Proxy is meant for cheap redirects, not the source of truth.
- **Google OAuth** (sign-in with Google) is layered on top of the same session system, via `arctic` (a small OAuth2/OIDC client — not NextAuth): `src/lib/google-auth.ts` builds the `arctic.Google` client from `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` and names the two short-lived state/PKCE-verifier cookies; `src/app/api/auth/google/route.ts` starts the authorization-code flow, `src/app/api/auth/google/callback/route.ts` validates it and calls `loginWithGoogle` (`src/lib/auth.ts`), which calls the same `createSession`. `User.passwordHash` is nullable to allow Google-only accounts (`googleId` nullable+unique alongside it); by design there is **no automatic account linking** — signing in with Google using an email already registered via password (or vice versa) returns an error rather than merging the accounts, since Google's email-ownership proof isn't treated as authoritative over an existing password account.

**Diary CRUD** lives in `src/lib/actions/diary.ts` as Server Actions: `createDiaryEntry` (used with `useActionState` from `/diary/new`), `getDiaryEntries`/`getDiaryEntry` (both re-check the session and, for `getDiaryEntry`, that the entry's `userId` matches — this is the only ownership check, there's no separate authorization layer).

**AI analysis flow**: creating an entry always saves immediately with `analysisStatus: "pending"` regardless of AI availability. `/diary/[id]` renders `AiFeedbackPanel` (client component), which — if status is `"pending"` — calls `POST /api/entries/[id]/analyze` once on mount. That route (`src/app/api/entries/[id]/analyze/route.ts`) calls `analyzeDiaryEntry` (`src/lib/ai/analyze.ts`: `@anthropic-ai/sdk`, model `claude-opus-4-8`, response shape enforced via `output_config.format` JSON schema rather than free-text parsing) and writes the result back, or sets `analysisStatus: "failed"` on error. Failure never blocks the entry from being saved; the panel shows a retry button.

**Design system** ("저녁의 편지" — dusk background / warm paper cards / amber lamp-glow, deliberately not the generic cream+serif AI-default look):
- `src/lib/fonts.ts` — three `next/font/google` roles: Hahmlet (display), Gowun_Dodum (body), IBM_Plex_Mono (data/labels). Exposed as CSS vars, wired into Tailwind via `globals.css`.
- `src/app/globals.css` — Tailwind v4 CSS-first config (there is no `tailwind.config.*`); color tokens (`--dusk`, `--paper`, `--ink`, `--ember`, `--sage`) and font vars are declared under `@theme inline`, so they're usable directly as Tailwind classes (`bg-dusk`, `text-ember`, `font-display`, etc.). The `.paper-surface` and `.glow-on-focus` utility classes are the two hand-written (non-Tailwind-generated) helpers.
- Motion/microinteractions use the `motion` package (Framer Motion's successor, imported as `motion/react`, not the deprecated `framer-motion` package name). Root layout wraps everything in `<MotionConfig reducedMotion="user">` for a global `prefers-reduced-motion` fallback; `AiFeedbackPanel` and the diary list additionally hand-roll their own reduced-motion branches for the signature "glow → mood badge stamp → staggered text reveal" sequence, since that specific choreography needs more control than the global config gives.

## Working in this codebase

This project targets **Next.js 16**, which has real breaking changes vs. older training data — see `AGENTS.md` above. The ones already load-bearing in this code: `params`/`cookies()`/`headers()` are fully async (no sync fallback), and the proxy/middleware file is `src/proxy.ts` exporting `proxy`, not `middleware.ts` exporting `middleware`. Before assuming a Next.js API works the way you remember, check `node_modules/next/dist/docs/`.

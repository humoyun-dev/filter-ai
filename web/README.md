# FilterAI Web (Next.js + Clerk + React Query)

Frontend for the FilterAI backend (`http://localhost:8000`) that ships startup idea scoring, VC matching, and pitch-training UI.

## What changed
- New branded landing page at `/` (Space Grotesk + Inter, gradients, glass cards, motion) with features, how-it-works, demo, pricing, FAQ, and CTA to `/app/pitch/new` and `/app/ideas/new`.
- Pitch training now supports both upload and in-browser recording (MediaRecorder) sharing the same create → upload-url → PUT → start-analysis pipeline.
- Pitch result page is fully polished: progress bars, metrics grid, highlights timeline, tips checklist, and better status badges.
- App shell refreshed (glassy sidebar, icons) plus dedicated idea create page at `/app/ideas/new`.
- Dashboard now includes quick actions, health indicator, and recent widgets; new Settings section (/app/settings/*) covers profile, security, preferences, notifications, billing, integrations, about with localStorage persistence.
- Upload URL handling uses a safe join helper to avoid double slashes and attaches auth headers when required.

## Prerequisites
- Node 18+ with Corepack (`pnpm` is recommended). If `pnpm` is missing, run `corepack pnpm install`.
- Backend running locally on `http://localhost:8000` with CORS origin **http://localhost:3000**.

## Setup
1) Copy the environment template:
```bash
cp .env.example .env.local
```
2) Edit values as needed:
   - `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000`
   - `NEXT_PUBLIC_AUTH_MODE=dev` (set to `clerk` to enforce Clerk auth)
   - Clerk keys when `NEXT_PUBLIC_AUTH_MODE=clerk`:
     - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
     - `CLERK_SECRET_KEY`
     - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`
     - `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
3) Install deps and run:
```bash
pnpm install
pnpm dev
```
Open http://localhost:3000.

## Auth modes
- `dev` (default): UI skips Clerk; requests are sent without `Authorization`.
- `clerk`: App is wrapped in `ClerkProvider`, `/app/*` uses Clerk session, and `Authorization: Bearer <JWT>` is attached to backend calls.

## Features
- **Landing page**: public marketing home with nav/hero/features/steps/demo/pricing/FAQ and CTAs into the app.
- **Ideas**: create ideas, queue scoring (`POST /ideas/{id}/score`), view latest score + dimensions, fetch matches, and refresh matching jobs.
- **Pitch training**: upload **or record** video → upload-url → PUT → start analysis → poll `/pitch-sessions/{id}/result` every 2s until done/failed; render metrics, scores, highlights, and tips.
- **Dashboard**: quick counts across ideas and pitch sessions.
- **Admin (VCs)**: admin-only CRUD for VC firms via `/admin/vcs`.
- **UI**: branded shadcn/Tailwind system with glass cards, gradients, motion, toasts, skeletons, and graceful error/retry states.

## How to use
- **Dashboard**: `/app` shows quick actions (new idea/pitch) and health badge.
- **Landing**: `/` is public marketing; CTA buttons go to `/app/pitch/new` or `/app/ideas/new` (Clerk mode will redirect to sign-in).
- **Ideas**
  1. Go to `/app/ideas`, fill the form, and submit.
  2. Open an idea detail, click **Score idea**; status polls automatically.
  3. Refresh matches to enqueue `/ideas/{id}/matches/refresh`.
- **Pitch training**
  1. Go to `/app/pitch/new`, choose **Upload** or **Record**.
  2. Both flows run: `POST /pitch-sessions` → `POST /pitch-sessions/{id}/upload-url` → `PUT upload_url` → `POST /pitch-sessions/{id}/start-analysis`.
  3. Detail page polls `/pitch-sessions/{id}/result` every 2s until `done`/`failed` and renders metrics/scores/highlights/tips.
- **Settings**
  - `/app/settings` overview plus profile, security, preferences, notifications, billing, integrations, about.
  - Preferences and notification toggles persist in `localStorage` (`filterai-preferences`); display name stored locally (`filterai-display-name`).
  - Security page shows current auth mode; integrations surfaces API base and `/health` info.
- **Admin VCs**
  - Requires `/me.role === "admin"`. Create firms and edit/delete rows.

## Test recording locally
1) Use Chrome/Edge (MediaRecorder supported) and allow camera+mic.  
2) Set `NEXT_PUBLIC_AUTH_MODE=dev` (or sign in with Clerk) and open `/app/pitch/new` → **Record** tab.  
3) Start recording, stop to preview, then **Use this take** to trigger upload-url → PUT → start-analysis and redirect to results.  
4) If permissions fail or MediaRecorder is unavailable, the UI suggests switching to the Upload tab (still uses the same backend pipeline).

## Commands
- `pnpm dev` – start Next.js
- `pnpm lint` – run Next.js lint

## Testing
- **Unit/component (Vitest + RTL + MSW)**  
  - `pnpm test` (uses `.env.test`, jsdom, dev auth)  
  - `pnpm test:ui` to run Vitest UI  
  - MSW handlers live in `src/tests/msw/handlers.ts` and cover `/me`, ideas, scoring, matches, pitch flows, upload, and polling (deterministic counters reset per test).
- **E2E (Playwright)**  
  - `pnpm test:e2e` (mocks API via Playwright routing by default)  
  - `pnpm test:e2e:ui` for headed/UI mode  
  - Set `RUN_E2E_REAL_BACKEND=1` to hit a real backend at `NEXT_PUBLIC_API_BASE_URL`; otherwise routes are mocked.
- **Test env**  
  - `.env.test` pins `NEXT_PUBLIC_AUTH_MODE=dev` and `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` (no real backend required).  
  - Query retries are disabled in tests to keep polling deterministic. Use `@slow` to mark slow cases if added.

## Assumptions
- Default auth mode is `dev` for faster local setup; switch to `clerk` when keys are provided.
- `content_type` for pitch upload/record is taken from `file.type`; backend accepts mp4/webm/quicktime even if storage_key ends with `raw.mp4`.
- MediaRecorder is expected to be available on modern Chromium; if not, the UI nudges users to use the Upload tab.
- Upload/record UI shows best-effort guidance (max size/duration) but does not enforce hard client-side limits beyond the browser and server responses.
- `/pitch-sessions/{id}/result` returns a `status` string even while pending; polling stops on `done`/`failed`.
- Idea list uses `GET /ideas` (limit 20) and does not soft-delete locally; backend handles `deleted_at`.
- Admin editing is limited to thesis (inline prompt) plus delete/create; deeper edits can be added later if needed.
- When using Clerk with the local API (`http://localhost:8000`), `/me` is skipped and a local dev user is used because the backend returns a non-string `created_at`. Switch to `dev` auth for local testing or run Clerk against a prod-ready backend.
- Upload URLs from the backend may be relative; the client joins them against `API_BASE_URL` and removes accidental double slashes before PUT.

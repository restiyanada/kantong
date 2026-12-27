# Kantong — Project Instructions

Personal IDR finance tracker built with Next.js (App Router), TypeScript, Tailwind CSS, Firestore (`firebase-admin`), Telegram Bot webhook, and a Google Apps Script Gmail forwarder.

## Key Architecture Rules

- **Field-level encryption:** Monetary amounts (`amount`, `principal`) are encrypted at rest via AES-256-GCM in `lib/crypto.ts`. Categories, notes, dates, banks, and statuses remain plaintext for querying/aggregation.
- **Dates & currency:** All dates are plain `YYYY-MM-DD` strings in `Asia/Jakarta` (`lib/telegram/dateUtils.ts`). Amounts are integer IDR formatted via `lib/format.ts`.
- **Pure domain modules:** Keep parsers (`lib/emailParsers/`, `lib/telegram/`) and calculations (`lib/aggregations.ts`, `lib/month.ts`) pure and decoupled from Firestore (`lib/db/`) and HTTP handlers (`app/api/`).
- **Security:** All API routes must fail closed on missing secrets (`lib/accessGate.ts`), Telegram updates must match `TELEGRAM_CHAT_ID`, and Server Actions must validate inputs after `requireAccess()`.
- **Email watcher:** `apps-script/kantong-email-watcher.gs` is intentionally a dumb forwarder; keep all parsing logic in `lib/emailParsers/` with Vitest fixtures.

## Commands

- `npm test` — run Vitest test suite
- `npm run lint` — run ESLint
- `npm run build` — build Next.js app (`next build --webpack`)

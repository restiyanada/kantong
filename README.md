# Kantong

Personal money tracker (IDR, `Asia/Jakarta`) built with Next.js, Firestore, Telegram Bot, and a Gmail Apps Script email watcher.

## Pockets

- **Daily** — income, expenses, monthly category breakdown, and payday-anchored category budgets.
- **Savings** — deposits/withdrawals grouped by savings goal.
- **Deposito** — fixed-term deposit certificates with date-derived maturity tracking.

## Setup

1. Copy `.env.example` to `.env.local` and fill in the values.
2. Install dependencies and run locally:

```bash
npm install
npm run dev
```

3. Run checks:

```bash
npm test
npm run lint
npm run build
```

4. For automated bank/Grab email logging, deploy [apps-script/kantong-email-watcher.gs](apps-script/kantong-email-watcher.gs) to Google Apps Script and configure `KANTONG_API_URL` and `KANTONG_API_SECRET`.
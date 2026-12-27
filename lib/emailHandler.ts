import { createDailyTransaction, dailyTransactionExistsForMessage } from "./db/dailyTransactions";
import { createSavingsTransaction, savingsTransactionExistsForMessage } from "./db/savingsTransactions";
import { alreadyNotifiedFailure, recordFailureNotified } from "./db/emailFailures";
import { parseSourceEmail, isSkip, isSavings } from "./emailParsers";

export interface IncomingEmail {
  from: string;
  subject: string;
  body: string;
  /** Gmail's unique message ID — the dedupe key (see emailParsers/types.ts). */
  messageId: string;
}

export type EmailOutcome =
  | {
      logged: true;
      category: string;
      amount: number;
      note: string;
      pending: boolean;
      /** Set when the email was a deposit into a Savings goal (`category` holds the goal). */
      savings?: true;
    }
  /** `notify: true` only for a genuine failure (couldn't parse at all) — a
   *  duplicate or a deliberate skip (self-transfer, e-wallet top-up) is
   *  expected behavior, not something worth pinging about. */
  | { logged: false; reason: string; notify: boolean };

/**
 * Handles one incoming bank/e-wallet email: parse, dedupe, and (if
 * everything checks out) write a new record to the Daily pocket or, for a
 * savings-goal deposit, the Savings pocket.
 *
 * Per PRD_Auto_Log_Bank_Emails.md section 7.3 — a parse failure (return
 * `null`) means we don't create a record at all, just report why. A `skip`
 * result (e.g. a Danamon self-transfer) is a deliberate no-op, not a
 * failure. Dedupe happens after parsing since which collection to check
 * depends on the result type.
 */
function isAlreadyExistsError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: unknown }).code;
  return code === 6 || code === "already-exists" || code === "ALREADY_EXISTS";
}

export async function handleIncomingEmail(
  email: IncomingEmail
): Promise<EmailOutcome> {
  const result = parseSourceEmail(email.from, email.subject, email.body);

  if (result === null) {
    const alreadyNotified = await alreadyNotifiedFailure(email.messageId);
    if (!alreadyNotified) await recordFailureNotified(email.messageId);
    return {
      logged: false,
      reason: "unrecognized sender or unparseable email",
      notify: !alreadyNotified,
    };
  }
  if (isSkip(result)) {
    return { logged: false, reason: result.reason, notify: false };
  }

  if (isSavings(result)) {
    const alreadyLogged = await savingsTransactionExistsForMessage(email.messageId);
    if (alreadyLogged) {
      return { logged: false, reason: "duplicate (already logged)", notify: false };
    }

    try {
      await createSavingsTransaction({
        direction: "in",
        amount: result.amount,
        goal: result.goal,
        note: result.note,
        date: result.date,
        sourceMessageId: email.messageId,
      });
    } catch (err) {
      if (isAlreadyExistsError(err)) {
        return { logged: false, reason: "duplicate (already logged)", notify: false };
      }
      throw err;
    }

    return {
      logged: true,
      category: result.goal,
      amount: result.amount,
      note: result.note,
      pending: false,
      savings: true,
    };
  }

  const alreadyLogged = await dailyTransactionExistsForMessage(email.messageId);
  if (alreadyLogged) {
    return { logged: false, reason: "duplicate (already logged)", notify: false };
  }

  try {
    await createDailyTransaction({
      type: "expense", // income auto-logging is out of scope (NG1)
      amount: result.amount,
      category: result.category,
      pending: result.pending,
      note: result.note,
      date: result.date,
      sourceMessageId: email.messageId,
    });
  } catch (err) {
    if (isAlreadyExistsError(err)) {
      return { logged: false, reason: "duplicate (already logged)", notify: false };
    }
    throw err;
  }

  return {
    logged: true,
    category: result.category,
    amount: result.amount,
    note: result.note,
    pending: result.pending,
  };
}

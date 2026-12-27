"use server";

import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/accessGate";
import { updateDailyTransaction } from "@/lib/db/dailyTransactions";
import { renameSavingsGoal as renameGoalInDb } from "@/lib/db/savingsTransactions";
import { DAILY_EXPENSE_CATEGORIES, DAILY_INCOME_CATEGORIES } from "@/types";

const ALLOWED_DAILY_CATEGORIES: ReadonlySet<string> = new Set([
  ...DAILY_EXPENSE_CATEGORIES,
  ...DAILY_INCOME_CATEGORIES,
]);

function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** Web edit form for a logged Daily transaction — amount/category/note/date only. */
export async function editDailyTransaction(id: string, formData: FormData): Promise<void> {
  await requireAccess();

  const trimmedId = id.trim();
  const amount = Math.round(Number(formData.get("amount")));
  const category = String(formData.get("category") ?? "").trim();
  const note = String(formData.get("note") ?? "").trim();
  const date = String(formData.get("date") ?? "").trim();

  if (
    !trimmedId ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !ALLOWED_DAILY_CATEGORIES.has(category) ||
    !isValidISODate(date)
  ) {
    return;
  }

  await updateDailyTransaction(trimmedId, { amount, category, note, date });

  revalidatePath("/");
}

/** Web rename sheet for a Savings goal. Renaming onto an existing goal merges them. */
export async function renameSavingsGoal(from: string, formData: FormData): Promise<void> {
  await requireAccess();

  const to = String(formData.get("to") ?? "").trim();
  if (!to || to === from) return;

  await renameGoalInDb(from, to);
  revalidatePath("/");
}

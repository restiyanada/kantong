"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { displayIDR, formatDateWithDay } from "@/lib/format";
import { categoryColor } from "@/lib/categoryColors";
import { useBalanceVisibility } from "@/lib/balanceVisibility";
import { filterDailyTransactions, groupTransactionsByDay } from "@/lib/aggregations";
import { editDailyTransaction } from "@/app/actions";
import { getTodayISO, addDays } from "@/lib/telegram/dateUtils";
import { Pagination } from "./Pagination";
import {
  DAILY_EXPENSE_CATEGORIES,
  DAILY_INCOME_CATEGORIES,
  type DailyTransactionDecrypted,
} from "@/types";

const TYPE_FILTERS = ["all", "expense", "income"] as const;
const DAYS_PER_PAGE = 3;

/** Bottom sheet (native <dialog>) for editing one transaction's amount/category/note/date. */
function EditSheet({
  transaction: t,
  onClose,
}: {
  transaction: DailyTransactionDecrypted;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const today = getTodayISO();
  const yesterday = addDays(today, -1);
  const [date, setDate] = useState(t.date);
  const [customDate, setCustomDate] = useState(t.date !== today && t.date !== yesterday);

  useEffect(() => ref.current?.showModal(), []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.stopPropagation()}
      className="m-0 mb-0 mt-auto w-full max-w-none rounded-t-2xl p-5 pb-8 backdrop:bg-black/40 sm:mx-auto sm:mb-auto sm:max-w-sm sm:rounded-2xl"
    >
      <form action={editDailyTransaction.bind(null, t.id)} onSubmit={onClose} className="space-y-3">
        <h3 className="text-sm font-medium text-[#1A1B1E]">Edit transaction</h3>
        <div className="flex gap-1.5">
          {([
            ["Today", today],
            ["Yesterday", yesterday],
          ] as const).map(([label, value]) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setDate(value);
                setCustomDate(false);
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                !customDate && date === value
                  ? "bg-[#1A1B1E] text-white"
                  : "border border-[#EAEAE6] text-[#6B6D70]"
              }`}
            >
              {label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomDate(true)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              customDate ? "bg-[#1A1B1E] text-white" : "border border-[#EAEAE6] text-[#6B6D70]"
            }`}
          >
            Other date
          </button>
        </div>
        {customDate && (
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
            className="w-full rounded-lg border border-[#EAEAE6] px-3 py-2 text-base"
          />
        )}
        <input type="hidden" name="date" value={date} />
        <select
          name="category"
          defaultValue={t.category}
          required
          className="w-full rounded-lg border border-[#EAEAE6] px-3 py-2 text-base"
        >
          {(t.type === "income" ? DAILY_INCOME_CATEGORIES : DAILY_EXPENSE_CATEGORIES).map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          name="amount"
          type="number"
          min={1}
          defaultValue={t.amount}
          required
          className="w-full rounded-lg border border-[#EAEAE6] px-3 py-2 text-base"
        />
        <input
          name="note"
          type="text"
          defaultValue={t.note}
          placeholder="Note"
          className="w-full rounded-lg border border-[#EAEAE6] px-3 py-2 text-base"
        />
        <div className="flex gap-2 pt-1">
          <button
            type="submit"
            className="flex-1 rounded-lg bg-[#1A1B1E] py-2.5 text-sm font-medium text-white"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="flex-1 rounded-lg border border-[#EAEAE6] py-2.5 text-sm text-[#6B6D70]"
          >
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function DailyTransactionList({
  transactions,
  month,
  category,
  onClearCategory,
}: {
  transactions: DailyTransactionDecrypted[];
  month: string;
  /** Set when a category in the breakdown above was clicked — narrows the list to it. */
  category?: string | null;
  onClearCategory?: () => void;
}) {
  const [type, setType] = useState<(typeof TYPE_FILTERS)[number]>("all");
  const [search, setSearch] = useState("");
  const filterKey = `${month}|${type}|${search}|${category ?? ""}`;
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ key: filterKey, page: nextPage });
  const [editingId, setEditingId] = useState<string | null>(null);
  const { hidden } = useBalanceVisibility();

  const filtered = useMemo(
    () =>
      filterDailyTransactions(transactions, {
        month,
        type,
        category: category ?? undefined,
        searchText: search,
      }),
    [transactions, month, type, category, search]
  );
  const groups = useMemo(() => groupTransactionsByDay(filtered), [filtered]);
  const totalPages = Math.max(1, Math.ceil(groups.length / DAYS_PER_PAGE));
  const pagedGroups = groups.slice((page - 1) * DAYS_PER_PAGE, page * DAYS_PER_PAGE);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex rounded-full bg-[#F0F0EE] p-0.5">
          {TYPE_FILTERS.map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`flex-1 rounded-full px-3.5 py-1.5 text-xs font-medium capitalize transition-all duration-150 sm:flex-none ${
                type === t ? "bg-white text-[#1A1B1E] shadow-sm" : "text-[#6B6D70] hover:text-[#1A1B1E]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-56">
          <Search
            size={14}
            strokeWidth={2}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#ADAFAF]"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes…"
            className="w-full rounded-full border border-[#EAEAE6] py-1.5 pl-8 pr-3 text-base text-[#1A1B1E] outline-none transition-colors duration-150 placeholder:text-[#ADAFAF] focus:border-[#1E7A5F]"
          />
        </div>
      </div>

      {category && (
        <button
          onClick={onClearCategory}
          className="mb-4 inline-flex items-center gap-1.5 rounded-full bg-[#F0F0EE] px-3 py-1 text-xs font-medium text-[#1A1B1E] transition-colors duration-150 hover:bg-[#EAEAE6]"
        >
          Category: {category} ✕
        </button>
      )}

      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-1 py-12 text-center">
          <p className="text-sm font-medium text-[#6B6D70]">No transactions match</p>
          <p className="text-xs text-[#ADAFAF]">Try a different filter or search term.</p>
        </div>
      ) : (
        <div>
          {pagedGroups.map((group) => (
            <div key={group.date}>
              <p className="pt-4 pb-1.5 text-xs font-semibold uppercase tracking-wide text-[#ADAFAF] first:pt-0">
                {formatDateWithDay(group.date)}
              </p>
              <ul className="divide-y divide-[#F0F0EE]">
                {group.transactions.map((t) => (
                  <li
                    key={t.id}
                    onClick={t.pending ? undefined : () => setEditingId(t.id)}
                    className={`flex items-start gap-3 py-3 transition-colors duration-150 sm:-mx-2 sm:px-2 sm:rounded-lg ${
                      t.pending ? "" : "cursor-pointer hover:bg-[#FAFAF9]"
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                        t.pending ? "border-2 border-[#B8862B] bg-white" : ""
                      }`}
                      style={t.pending ? undefined : { backgroundColor: categoryColor(t.category) }}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-medium text-[#1A1B1E]">
                          {t.note || "—"}
                        </span>
                        <span
                          className={`shrink-0 tabular-nums text-sm font-semibold ${
                            t.type === "income" ? "text-[#1E7A5F]" : "text-[#B23B3B]"
                          }`}
                        >
                          {t.type === "income" ? "+" : "-"}
                          {displayIDR(t.amount, hidden)}
                        </span>
                      </div>
                      <p
                        className={`mt-0.5 text-xs ${
                          t.pending ? "font-medium text-[#B8862B]" : "text-[#8A8C8E]"
                        }`}
                      >
                        {t.pending ? "Needs a category" : t.category}
                      </p>
                    </div>
                    {editingId === t.id && (
                      <EditSheet transaction={t} onClose={() => setEditingId(null)} />
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}

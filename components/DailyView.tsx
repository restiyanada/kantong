"use client";

import { useMemo, useRef, useState } from "react";
import type { DailyTransactionDecrypted } from "@/types";
import {
  computeDailySpend,
  filterByTimeRange,
  computeCategoryBreakdown,
  computeCycleSpendByCategory,
  computeMonthlyExpense,
  type TimeRange,
} from "@/lib/aggregations";
import { shiftMonth, budgetCycleOf, formatMonthLabel, PAYDAY_DAY } from "@/lib/month";
import { displayIDR } from "@/lib/format";
import { useBalanceVisibility } from "@/lib/balanceVisibility";
import { categoryColor } from "@/lib/categoryColors";
import { BalanceCard } from "./BalanceCard";
import { TimeRangeTabs } from "./TimeRangeTabs";
import { TrendChart, type TrendSeries } from "./TrendChart";
import { AllocationList } from "./AllocationList";
import { MonthNav } from "./MonthNav";
import { DailyTransactionList } from "./DailyTransactionList";
import { Panel } from "./Panel";

const DAILY_SPEND_SERIES: TrendSeries[] = [{ key: "expense", color: "#B23B3B" }];

export function DailyView({
  transactions,
  todayISO,
  budgets,
}: {
  transactions: DailyTransactionDecrypted[];
  todayISO: string;
  /** Category -> monthly limit for the current pay cycle. */
  budgets: Record<string, number>;
}) {
  const currentMonth = todayISO.slice(0, 7);
  const [range, setRange] = useState<TimeRange>("1M");
  const [month, setMonth] = useState(currentMonth);
  const [category, setCategory] = useState<string | null>(null);
  const transactionsRef = useRef<HTMLDivElement>(null);

  const dailySpend = useMemo(() => computeDailySpend(transactions), [transactions]);
  const chartPoints = useMemo(
    () => filterByTimeRange(dailySpend, range, todayISO),
    [dailySpend, range, todayISO]
  );
  const monthlyExpense = useMemo(
    () => computeMonthlyExpense(transactions, month),
    [transactions, month]
  );
  const previousMonthExpense = useMemo(
    () => computeMonthlyExpense(transactions, shiftMonth(month, -1)),
    [transactions, month]
  );
  const { hidden } = useBalanceVisibility();
  const categoryBreakdown = useMemo(
    () => computeCategoryBreakdown(transactions, month),
    [transactions, month]
  );

  const cycle = budgetCycleOf(todayISO, PAYDAY_DAY);
  const cycleSpend = useMemo(
    () => computeCycleSpendByCategory(transactions, cycle, PAYDAY_DAY),
    [transactions, cycle]
  );
  const budgetItems = Object.entries(budgets)
    .filter(([, limit]) => Number.isFinite(limit) && limit > 0)
    .map(([budgetCategory, limit]) => ({
      label: budgetCategory,
      value: cycleSpend[budgetCategory] ?? 0,
      color: categoryColor(budgetCategory),
      limit,
    }))
    .sort((a, b) => b.value / b.limit - a.value / a.limit);

  return (
    <div className="space-y-4 sm:space-y-6">
      <BalanceCard
        label={month === currentMonth ? "Spending this month" : `Spending in ${formatMonthLabel(month)}`}
        balance={monthlyExpense}
        caption={`vs ${displayIDR(previousMonthExpense, hidden)} in ${formatMonthLabel(shiftMonth(month, -1))}`}
      />

      {budgetItems.length > 0 && (
        <Panel>
          <h2 className="mb-4 text-sm font-medium text-[#1A1B1E]">
            Budget — cycle since {PAYDAY_DAY} {formatMonthLabel(cycle)}
          </h2>
          <AllocationList items={budgetItems} />
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5 lg:gap-6">
        <Panel className="lg:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[#1A1B1E]">Daily spending</h2>
            <TimeRangeTabs value={range} onChange={setRange} />
          </div>
          <TrendChart points={chartPoints} series={DAILY_SPEND_SERIES} />
        </Panel>

        <Panel className="lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-medium text-[#1A1B1E]">Category breakdown</h2>
            <MonthNav month={month} onChange={setMonth} />
          </div>
          {categoryBreakdown.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center gap-1 text-center">
              <p className="text-sm font-medium text-[#6B6D70]">No expenses this month</p>
              <p className="text-xs text-[#ADAFAF]">
                Categories will appear here once you log some.
              </p>
            </div>
          ) : (
            <AllocationList
              items={categoryBreakdown.map((c) => ({
                label: c.category,
                value: c.total,
                color: categoryColor(c.category),
                onClick: () => {
                  setCategory(c.category);
                  transactionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                },
              }))}
            />
          )}
        </Panel>
      </div>

      <div ref={transactionsRef}>
        <Panel>
          <h2 className="mb-4 text-sm font-medium text-[#1A1B1E]">Transactions</h2>
          <DailyTransactionList
            transactions={transactions}
            month={month}
            category={category}
            onClearCategory={() => setCategory(null)}
          />
        </Panel>
      </div>
    </div>
  );
}

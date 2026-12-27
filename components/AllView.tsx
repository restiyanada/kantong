"use client";

import { useMemo, useState } from "react";
import { Wallet, PiggyBank, Landmark } from "lucide-react";
import {
  computeDepositoTotal,
  computeMonthChange,
  computeNetWorthOverTime,
  computeSavingsBalance,
  filterByTimeRange,
  type TimeRange,
} from "@/lib/aggregations";
import { displaySignedIDR } from "@/lib/format";
import { useBalanceVisibility } from "@/lib/balanceVisibility";
import { BalanceCard } from "./BalanceCard";
import { Panel } from "./Panel";
import { TimeRangeTabs } from "./TimeRangeTabs";
import { TrendChart, type TrendSeries } from "./TrendChart";
import { AllocationList } from "./AllocationList";
import type {
  DailyTransactionDecrypted,
  SavingsTransactionDecrypted,
  DepositoCertificateDecrypted,
} from "@/types";

const POCKET_META = [
  { key: "daily", label: "Daily", color: "#3B6FA0", icon: Wallet },
  { key: "savings", label: "Savings", color: "#8659B5", icon: PiggyBank },
  { key: "deposito", label: "Deposito", color: "#2E8F94", icon: Landmark },
] as const;

const SAVINGS_DEPOSITO_SERIES: TrendSeries[] = [
  { key: "savings", label: "Savings", color: "#8659B5" },
  { key: "deposito", label: "Deposito", color: "#2E8F94" },
];

export function AllView({
  daily,
  savings,
  deposito,
  todayISO,
  onSelectDeposito,
}: {
  daily: DailyTransactionDecrypted[];
  savings: SavingsTransactionDecrypted[];
  deposito: DepositoCertificateDecrypted[];
  todayISO: string;
  onSelectDeposito: () => void;
}) {
  const [range, setRange] = useState<TimeRange>("3M");
  const { hidden } = useBalanceVisibility();

  // Savings and Deposito are funded from the same bank money that income/expenses
  // flow through, so Daily is whatever logged flow isn't parked in them.
  const dailyFlow = useMemo(
    () => daily.reduce((sum, t) => sum + (t.type === "income" ? t.amount : -t.amount), 0),
    [daily]
  );
  const savingsBalance = useMemo(() => computeSavingsBalance(savings), [savings]);
  const depositoTotal = useMemo(
    () => computeDepositoTotal(deposito, todayISO),
    [deposito, todayISO]
  );

  const values: Record<string, number> = {
    daily: dailyFlow - savingsBalance - depositoTotal,
    savings: savingsBalance,
    deposito: depositoTotal,
  };

  const trendPoints = useMemo(
    () => computeNetWorthOverTime(daily, savings, deposito, todayISO),
    [daily, savings, deposito, todayISO]
  );
  const chartPoints = useMemo(
    () => filterByTimeRange(trendPoints, range, todayISO),
    [trendPoints, range, todayISO]
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      <BalanceCard
        label="Total net worth"
        balance={dailyFlow}
        caption={`${displaySignedIDR(computeMonthChange(trendPoints, todayISO), hidden)} this month`}
      />

      <Panel>
        <h2 className="mb-5 text-sm font-medium text-[#1A1B1E]">Proportion of net worth</h2>
        <AllocationList
          items={POCKET_META.map((p) => ({
            label: p.label,
            value: values[p.key],
            color: p.color,
            icon: p.icon,
            onClick: p.key === "deposito" ? onSelectDeposito : undefined,
          }))}
        />
      </Panel>

      <Panel>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-[#1A1B1E]">Savings &amp; Deposito over time</h2>
          <TimeRangeTabs value={range} onChange={setRange} />
        </div>
        <TrendChart points={chartPoints} series={SAVINGS_DEPOSITO_SERIES} stacked />
      </Panel>
    </div>
  );
}

import { useCallback, useState } from "react"
import { ArrowRight, CircleAlert, Landmark, Receipt, RefreshCw, TrendingUp, Wallet } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ChartCard, ProfitChart, ProfitTable, RevenueExpenseChart, RevenueExpenseTable } from "@/features/finance/components/finance-charts"
import { FinanceKpis } from "@/features/finance/components/finance-kpis"
import { MenuEvaluationPanel } from "@/features/finance/components/menu-evaluation-panel"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeService } from "@/services/finance.service"
import type { AccountBalance, FinancePeriodQuery } from "@/types/finance"

type RangeKey = "30d" | "12m"

const pad = (value: number) => String(value).padStart(2, "0")
const toDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

function rangeQuery(range: RangeKey): FinancePeriodQuery {
  const today = new Date()

  if (range === "12m") {
    return { start_date: toDate(new Date(today.getFullYear(), today.getMonth() - 11, 1)), end_date: toDate(today), granularity: "month" }
  }

  const start = new Date(today)
  start.setDate(today.getDate() - 29)

  return { start_date: toDate(start), end_date: toDate(today), granularity: "day" }
}

const ranges: Array<{ key: RangeKey; label: string }> = [
  { key: "30d", label: "30 hari" },
  { key: "12m", label: "12 bulan" },
]

/**
 * Financial summary: today / month-to-date figures, revenue vs expenses and net profit charts,
 * and (on the finance page) cash, bank and clearing balances. Each part is shown only with its
 * permission. All figures come from POSTED journals.
 */
export function FinanceOverview({ variant }: { variant: "dashboard" | "page" }) {
  const { can } = useAuth()
  const canDashboard = can("financial_dashboard.view")
  const canAnalytics = can("financial_analytics.view")
  const [range, setRange] = useState<RangeKey>("30d")

  if (!canDashboard && !canAnalytics) {
    return null
  }

  return (
    <section aria-labelledby="finance-overview-title" className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="finance-overview-title" className="text-lg font-semibold text-foreground">
            Keuangan
          </h2>
          <p className="text-sm text-muted-foreground">Dari jurnal yang sudah diposting. Pengeluaran draft belum dihitung.</p>
        </div>
        <div className="flex items-center gap-2">
          {canAnalytics && (
            <div role="group" aria-label="Rentang grafik" className="flex rounded-xl bg-stone-100 p-1">
              {ranges.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  aria-pressed={range === option.key}
                  onClick={() => setRange(option.key)}
                  className={cn("h-8 rounded-lg px-3 text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring", range === option.key ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground")}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {variant === "dashboard" && (
            <Button asChild variant="outline" className="h-10 gap-1.5 rounded-xl px-3">
              <Link to="/finance">
                Detail
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {canDashboard && <FinanceFigures showBalances={variant === "page"} />}
      {canAnalytics && variant === "page" && <FinanceKpis />}
      {canAnalytics && <FinanceCharts key={range} range={range} />}

    </section>
  )
}

const loadDashboard = (signal: AbortSignal) => financeService.dashboard(signal)

function FinanceFigures({ showBalances }: { showBalances: boolean }) {
  const { status, data, error, reload } = useApiResource(loadDashboard)

  if (status === "loading") {
    return (
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {error?.status === 403 ? "Akun Anda tidak dapat melihat ringkasan keuangan." : (error?.message ?? "Ringkasan keuangan tidak dapat dimuat.")}
        {error?.status !== 403 && (
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg" onClick={() => void reload().catch(() => undefined)}>
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Coba lagi
          </Button>
        )}
      </div>
    )
  }

  const month = data.month_to_date
  const margin = month.net_revenue > 0 ? Math.round((month.net_profit / month.net_revenue) * 100) : null
  const sum = (accounts: AccountBalance[]) => accounts.reduce((total, account) => total + account.balance, 0)

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Figure icon={TrendingUp} label="Pendapatan hari ini" value={formatRupiah(data.today.net_revenue)} hint={`Laba bersih ${formatRupiah(data.today.net_profit)}`} />
        <Figure icon={Receipt} label="Pendapatan bulan ini" value={formatRupiah(month.net_revenue)} hint={`HPP ${formatRupiah(month.cost_of_goods_sold)} · beban ${formatRupiah(month.operating_expenses)}`} />
        <Figure
          icon={Wallet}
          label="Laba bersih bulan ini"
          value={formatRupiah(month.net_profit)}
          hint={margin !== null ? `Margin ${margin}% · laba kotor ${formatRupiah(month.gross_profit)}` : `Laba kotor ${formatRupiah(month.gross_profit)}`}
          tone={month.net_profit < 0 ? "negative" : "brand"}
        />
        <Figure icon={Landmark} label="Kas & bank" value={formatRupiah(sum(data.cash_and_bank))} hint={`Clearing QRIS/EDC ${formatRupiah(sum(data.payment_clearing))}`} />
      </div>

      {data.missing_cost.missing_cost && (
        <p role="status" className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Ada {data.missing_cost.lines} penjualan bulan ini ({formatRupiah(data.missing_cost.sales_amount)}) tanpa HPP, misalnya menu tanpa resep. Laba kotor terlihat lebih besar dari
            seharusnya{data.missing_cost.menus.length > 0 && `: ${data.missing_cost.menus.slice(0, 3).map((menu) => menu.menu_name).join(", ")}`}.
          </span>
        </p>
      )}

      {data.draft_expenses > 0 && <p className="text-xs text-muted-foreground">{data.draft_expenses} pengeluaran masih draft dan belum masuk laporan.</p>}

      {showBalances && (
        <div className="grid gap-3 md:grid-cols-3">
          <BalanceList title="Kas & bank" accounts={data.cash_and_bank} />
          <BalanceList title="Clearing pembayaran" accounts={data.payment_clearing} />
          <BalanceList title="Persediaan" accounts={data.inventory} />
        </div>
      )}

      {showBalances && data.menu_evaluation && (
        <div className="pt-3">
          <MenuEvaluationPanel evaluation={data.menu_evaluation} />
        </div>
      )}
    </div>
  )
}

function Figure({ icon: Icon, label, value, hint, tone }: { icon: typeof Wallet; label: string; value: string; hint: string; tone?: "brand" | "negative" }) {
  return (
    <div className={cn("min-w-0 rounded-2xl border bg-card p-4", tone === "brand" ? "border-brand/30 bg-brand-light/40" : tone === "negative" ? "border-red-200 bg-red-50/60" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 text-stone-400" aria-hidden="true" />
        {label}
      </p>
      <p className={cn("mt-1.5 truncate text-xl font-semibold tracking-tight tabular-nums", tone === "negative" ? "text-red-700" : "text-foreground")} title={value}>
        {value}
      </p>
      <p className="truncate text-xs text-muted-foreground" title={hint}>
        {hint}
      </p>
    </div>
  )
}

function BalanceList({ title, accounts }: { title: string; accounts: AccountBalance[] }) {
  return (
    <div className="rounded-2xl border border-border bg-card">
      <h3 className="border-b border-border px-4 py-2.5 text-sm font-semibold text-foreground">{title}</h3>
      {accounts.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">Belum ada akun.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {accounts.map((account) => (
            <li key={account.account_id} className="flex justify-between gap-3 px-4 py-2">
              <span className="min-w-0 truncate text-muted-foreground">
                <span className="font-mono text-xs">{account.code}</span> {account.name}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{formatRupiah(account.balance)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function FinanceCharts({ range }: { range: RangeKey }) {
  const query = rangeQuery(range)
  const queryKey = JSON.stringify(query)
  const loadRevenue = useCallback((signal: AbortSignal) => financeService.revenueExpenses(JSON.parse(queryKey) as FinancePeriodQuery, signal), [queryKey])
  const loadProfit = useCallback((signal: AbortSignal) => financeService.profit(JSON.parse(queryKey) as FinancePeriodQuery, signal), [queryKey])
  const revenue = useApiResource(loadRevenue)
  const profit = useApiResource(loadProfit)
  const periodLabel = range === "12m" ? "12 bulan terakhir" : "30 hari terakhir"

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {revenue.data ? (
        <ChartCard
          title="Pendapatan vs pengeluaran"
          subtitle={`${periodLabel} · ${formatRupiah(revenue.data.totals.revenue)} masuk, ${formatRupiah(revenue.data.totals.expenses)} keluar`}
          legend={[
            { label: "Pendapatan bersih", color: "var(--series-revenue)" },
            { label: "Pengeluaran (HPP + beban)", color: "var(--series-expenses)" },
          ]}
          table={<RevenueExpenseTable points={revenue.data.series} granularity={revenue.data.granularity} />}
        >
          <RevenueExpenseChart points={revenue.data.series} granularity={revenue.data.granularity} />
        </ChartCard>
      ) : (
        <ChartPlaceholder status={revenue.status} message={revenue.error?.message} onRetry={() => void revenue.reload().catch(() => undefined)} />
      )}
      {profit.data ? (
        <ChartCard
          title="Laba bersih"
          subtitle={`${periodLabel} · total ${formatRupiah(profit.data.totals.net_profit)} (laba kotor ${formatRupiah(profit.data.totals.gross_profit)})`}
          table={<ProfitTable points={profit.data.series} granularity={profit.data.granularity} />}
        >
          <ProfitChart points={profit.data.series} granularity={profit.data.granularity} />
        </ChartCard>
      ) : (
        <ChartPlaceholder status={profit.status} message={profit.error?.message} onRetry={() => void profit.reload().catch(() => undefined)} />
      )}
    </div>
  )
}

function ChartPlaceholder({ status, message, onRetry }: { status: string; message?: string; onRetry: () => void }) {
  if (status === "loading") {
    return <Skeleton className="h-[330px] rounded-2xl" />
  }

  return (
    <div className="flex h-[330px] flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
      {message ?? "Grafik tidak dapat dimuat."}
      <Button variant="outline" className="h-9 gap-1.5 rounded-lg" onClick={onRetry}>
        <RefreshCw className="size-3.5" aria-hidden="true" />
        Coba lagi
      </Button>
    </div>
  )
}

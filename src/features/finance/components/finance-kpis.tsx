import { ArrowDownRight, ArrowRight, ArrowUpRight, RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { describeFinanceError } from "@/features/finance/lib/finance-labels"
import { formatPercent } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeService } from "@/services/finance.service"
import type { AnalyticsTotals } from "@/types/finance"

const pad = (value: number) => String(value).padStart(2, "0")
const toDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" })
const changeFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 })

/** Month to date and the same days of the previous month (shorter months end on their last day). */
function comparisonPeriods(today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), 1)
  const previousStart = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const previousLastDay = new Date(today.getFullYear(), today.getMonth(), 0).getDate()
  const previousEnd = new Date(today.getFullYear(), today.getMonth() - 1, Math.min(today.getDate(), previousLastDay))

  return {
    current: { start_date: toDate(start), end_date: toDate(today) },
    previous: { start_date: toDate(previousStart), end_date: toDate(previousEnd) },
    label: `${dayFormatter.format(previousStart)} – ${dayFormatter.format(previousEnd)}`,
  }
}

type Direction = "higher-is-better" | "higher-is-cost"

interface KpiDefinition {
  key: keyof AnalyticsTotals
  label: string
  kind: "money" | "percent"
  direction: Direction
}

const kpis: KpiDefinition[] = [
  { key: "gross_sales", label: "Penjualan kotor", kind: "money", direction: "higher-is-better" },
  { key: "net_revenue", label: "Pendapatan bersih", kind: "money", direction: "higher-is-better" },
  { key: "cost_of_goods_sold", label: "HPP (COGS)", kind: "money", direction: "higher-is-cost" },
  { key: "gross_profit", label: "Laba kotor", kind: "money", direction: "higher-is-better" },
  { key: "operating_expenses", label: "Beban operasional", kind: "money", direction: "higher-is-cost" },
  { key: "net_profit", label: "Laba bersih", kind: "money", direction: "higher-is-better" },
  { key: "food_cost_percentage", label: "Food cost", kind: "percent", direction: "higher-is-cost" },
  { key: "gross_margin_percentage", label: "Gross margin", kind: "percent", direction: "higher-is-better" },
]

const loadComparison = async (signal: AbortSignal) => {
  const periods = comparisonPeriods()
  const [current, previous] = await Promise.all([financeService.daily(periods.current, signal), financeService.daily(periods.previous, signal)])
  const totals = (value: AnalyticsTotals | []) => (Array.isArray(value) ? null : value)

  return { current: totals(current.totals), previous: totals(previous.totals), label: periods.label }
}

/**
 * The eight P&L indicators of this month to date against the same days of last month, from
 * POSTED journals (GET /v1/financial/analytics/daily; every figure and ratio is the server's).
 * The arrow shows the direction of the change; its colour says whether that change is good:
 * a rise in COGS, expenses or food cost is shown as a cost increase, not as an improvement.
 */
export function FinanceKpis() {
  const { status, data, error, reload } = useApiResource(loadComparison)

  if (status === "loading") {
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-28 rounded-2xl" />
        ))}
      </div>
    )
  }

  if (!data || !data.current) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {describeFinanceError(error, "Indikator keuangan tidak dapat dimuat.")}
        <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg" onClick={() => void reload().catch(() => undefined)}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Coba lagi
        </Button>
      </div>
    )
  }

  const { current, previous } = data

  return (
    <section aria-labelledby="finance-kpi-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="finance-kpi-title" className="text-lg font-semibold text-foreground">
          Kinerja bulan ini
        </h2>
        <p className="text-xs text-muted-foreground">Dibanding periode yang sama bulan lalu ({data.label})</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiTile key={kpi.key} definition={kpi} value={current[kpi.key] as number | null} previous={previous ? (previous[kpi.key] as number | null) : null} />
        ))}
      </div>
    </section>
  )
}

function KpiTile({ definition, value, previous }: { definition: KpiDefinition; value: number | null; previous: number | null }) {
  const formatted = definition.kind === "money" ? (value === null ? "—" : formatRupiah(value)) : formatPercent(value)
  const change = describeChange(definition, value, previous)

  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{definition.label}</p>
      <p className={cn("mt-1.5 truncate text-xl font-semibold tracking-tight tabular-nums", definition.key === "net_profit" && value !== null && value < 0 ? "text-red-700" : "text-foreground")} title={formatted}>
        {formatted}
      </p>
      {change ? (
        <p className={cn("mt-0.5 flex items-center gap-1 text-xs font-medium", change.tone)}>
          <change.icon className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{change.text}</span>
        </p>
      ) : (
        <p className="mt-0.5 text-xs text-muted-foreground">Belum ada pembanding</p>
      )}
    </div>
  )
}

/**
 * Change against the previous period: percent change for amounts, percentage points for
 * ratios. No comparison when either side is unknown or the previous amount is zero.
 */
function describeChange(definition: KpiDefinition, value: number | null, previous: number | null) {
  if (value === null || previous === null) {
    return null
  }

  const difference = value - previous

  if (difference === 0) {
    return { icon: ArrowRight, text: "Sama dengan bulan lalu", tone: "text-muted-foreground" }
  }

  const isUp = difference > 0
  const isGood = definition.direction === "higher-is-better" ? isUp : !isUp
  const icon = isUp ? ArrowUpRight : ArrowDownRight
  const tone = isGood ? "text-emerald-700" : "text-red-700"
  const sign = isUp ? "+" : "−"

  if (definition.kind === "percent") {
    return { icon, text: `${sign}${changeFormatter.format(Math.abs(difference))} poin${definition.direction === "higher-is-cost" && isUp ? " (biaya naik)" : ""}`, tone }
  }

  if (previous === 0) {
    return { icon, text: `${sign}${formatRupiah(Math.abs(difference))} dari Rp 0`, tone }
  }

  const percent = (difference / Math.abs(previous)) * 100
  const suffix = definition.direction === "higher-is-cost" ? (isUp ? " (biaya naik)" : " (biaya turun)") : ""

  return { icon, text: `${sign}${changeFormatter.format(Math.abs(percent))}%${suffix}`, tone }
}

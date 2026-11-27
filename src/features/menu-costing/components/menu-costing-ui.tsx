import type { ReactNode } from "react"
import { CalendarDays } from "lucide-react"

import { Input } from "@/components/ui/input"
import { DateRangeFilter } from "@/features/finance/components/finance-ui"
import { currentMonth, readPeriod } from "@/features/menu-costing/lib/report-period"
import { cn } from "@/lib/utils"

/** Month picker or a date range, stored in the URL (mode, month, from, to). */
export function PeriodFilter({ searchParams, updateParams }: { searchParams: URLSearchParams; updateParams: (changes: Record<string, string | null>) => void }) {
  const period = readPeriod(searchParams)

  return (
    <div className="flex min-w-0 flex-col gap-2 @xl/toolbar:flex-row @xl/toolbar:items-center">
      <div role="radiogroup" aria-label="Jenis periode" className="grid shrink-0 grid-cols-2 rounded-xl bg-stone-100 p-1">
        {(["month", "range"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={period.mode === mode}
            onClick={() => updateParams({ mode: mode === "month" ? null : "range" })}
            className={cn("h-8 rounded-lg px-3 text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring", period.mode === mode ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground")}
          >
            {mode === "month" ? "Bulan" : "Rentang"}
          </button>
        ))}
      </div>
      {period.mode === "month" ? (
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input type="month" value={period.month} max={currentMonth()} onChange={(event) => updateParams({ month: event.target.value && event.target.value !== currentMonth() ? event.target.value : null })} aria-label="Bulan" className="h-9 w-44 rounded-lg" />
        </div>
      ) : (
        <DateRangeFilter from={period.from} to={period.to} onChange={(changes) => updateParams({ ...(changes.from !== undefined && { from: changes.from }), ...(changes.to !== undefined && { to: changes.to }) })} />
      )}
    </div>
  )
}

export function SummaryTile({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "brand" | "warning" | "negative" }) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-2xl border bg-card p-4",
        tone === "brand" ? "border-brand/30 bg-brand-light/40" : tone === "warning" ? "border-amber-200 bg-amber-50/60" : tone === "negative" ? "border-red-200 bg-red-50/60" : "border-border",
      )}
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1.5 truncate text-xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/** Clickable column header that toggles the server / client sort. */
export function SortHeader({ label, active, direction, onClick, align = "left" }: { label: string; active: boolean; direction: "asc" | "desc"; onClick: () => void; align?: "left" | "right" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Urutkan menurut ${label}`}
      className={cn("inline-flex items-center gap-1 rounded uppercase outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", align === "right" && "flex-row-reverse", active && "text-foreground")}
    >
      {label}
      <span aria-hidden="true" className={cn("text-[10px]", !active && "opacity-30")}>
        {active && direction === "asc" ? "▲" : "▼"}
      </span>
    </button>
  )
}

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { BarChart3, Table2 } from "lucide-react"

import { bucketLabel, bucketTitle, formatCompact, labelStride, niceTicks } from "@/features/finance/lib/chart-scale"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { Granularity, ProfitPoint, RevenueExpensePoint } from "@/types/finance"

/**
 * Chart roles. Categorical slots 1 (blue) and 2 (orange) of the validated reference palette for
 * the revenue / expenses pair; slot 3 (aqua) for the single profit series. Text never uses
 * series colors.
 */
const chartVars = {
  "--series-revenue": "#2a78d6",
  "--series-expenses": "#eb6834",
  "--series-profit": "#1baf7a",
  "--chart-grid": "#e7e5e4",
  "--chart-zero": "#a8a29e",
} as CSSProperties

const HEIGHT = 240
const MARGIN = { top: 12, right: 8, bottom: 28, left: 52 }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)

  useLayoutEffect(() => {
    const element = ref.current

    if (!element) {
      return
    }

    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return { ref, width }
}

const bucketOf = (point: { date?: string; month?: string }) => point.date ?? point.month ?? ""

interface ChartCardProps {
  title: string
  subtitle?: ReactNode
  legend?: Array<{ label: string; color: string }>
  table: ReactNode
  children: ReactNode
  className?: string
}

/** Title, legend (2+ series), a chart / table switch and the plot. */
export function ChartCard({ title, subtitle, legend, table, children, className }: ChartCardProps) {
  const [view, setView] = useState<"chart" | "table">("chart")

  return (
    <section style={chartVars} className={cn("min-w-0 rounded-2xl border border-border bg-card p-5 shadow-soft", className)} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground">{title}</h3>
          {subtitle && <div className="mt-0.5 text-sm text-muted-foreground">{subtitle}</div>}
        </div>
        <div role="group" aria-label="Tampilan" className="flex rounded-lg bg-stone-100 p-0.5">
          {(["chart", "table"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              aria-label={option === "chart" ? "Tampilkan grafik" : "Tampilkan tabel"}
              onClick={() => setView(option)}
              className={cn("flex size-8 items-center justify-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", view === option ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground")}
            >
              {option === "chart" ? <BarChart3 className="size-4" aria-hidden="true" /> : <Table2 className="size-4" aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>
      {legend && view === "chart" && (
        <ul className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
          {legend.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ background: item.color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {view === "chart" ? children : <div className="max-h-72 overflow-y-auto">{table}</div>}
    </section>
  )
}

function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const left = Math.min(Math.max(x, 90), width - 90)

  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 w-44 -translate-x-1/2 rounded-xl border border-border bg-card px-3 py-2 text-xs shadow-soft animate-in fade-in-0 duration-100"
      style={{ left }}
    >
      {children}
    </div>
  )
}

function TooltipRow({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="flex items-center gap-1.5 text-muted-foreground">
        {color && <span className="size-2 rounded-full" style={{ background: color }} aria-hidden="true" />}
        {label}
      </span>
      <span className="font-semibold text-foreground tabular-nums">{value}</span>
    </div>
  )
}

/** Shared axes: recessive gridlines, a stronger zero line, y ticks, sparse x labels. */
function Axes({ ticks, y, innerWidth, buckets, granularity, xCenter }: { ticks: number[]; y: (value: number) => number; innerWidth: number; buckets: string[]; granularity: Granularity; xCenter: (index: number) => number }) {
  const stride = labelStride(buckets.length, innerWidth)

  return (
    <g>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={0} x2={innerWidth} y1={y(tick)} y2={y(tick)} stroke={tick === 0 ? "var(--chart-zero)" : "var(--chart-grid)"} strokeWidth={1} shapeRendering="crispEdges" />
          <text x={-8} y={y(tick)} dy="0.32em" textAnchor="end" className="fill-muted-foreground text-[11px] tabular-nums">
            {formatCompact(tick)}
          </text>
        </g>
      ))}
      {buckets.map((bucket, index) =>
        index % stride === 0 ? (
          <text key={bucket} x={xCenter(index)} y={HEIGHT - MARGIN.top - MARGIN.bottom + 18} textAnchor="middle" className="fill-muted-foreground text-[11px]">
            {bucketLabel(bucket, granularity)}
          </text>
        ) : null,
      )}
    </g>
  )
}

/** Bar from the baseline to `value`, with a 4px rounded data end (top when positive, bottom when negative). */
function barPath(x: number, width: number, yBase: number, yValue: number): string {
  const height = Math.abs(yBase - yValue)

  if (height < 0.5) {
    return ""
  }

  const radius = Math.min(4, width / 2, height)
  const up = yValue < yBase

  return up
    ? `M${x},${yBase} V${yValue + radius} Q${x},${yValue} ${x + radius},${yValue} H${x + width - radius} Q${x + width},${yValue} ${x + width},${yValue + radius} V${yBase} Z`
    : `M${x},${yBase} V${yValue - radius} Q${x},${yValue} ${x + radius},${yValue} H${x + width - radius} Q${x + width},${yValue} ${x + width},${yValue - radius} V${yBase} Z`
}

interface RevenueExpenseChartProps {
  points: RevenueExpensePoint[]
  granularity: Granularity
}

/** Grouped bars: revenue vs expenses per day or month (zeros included). */
export function RevenueExpenseChart({ points, granularity }: RevenueExpenseChartProps) {
  const { ref, width } = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const ticks = niceTicks(Math.min(...points.map((point) => Math.min(point.revenue, point.expenses)), 0), Math.max(...points.map((point) => Math.max(point.revenue, point.expenses)), 0))
  const [min, max] = [ticks[0], ticks[ticks.length - 1]]
  const y = (value: number) => innerHeight - ((value - min) / (max - min)) * innerHeight
  const band = points.length > 0 ? innerWidth / points.length : 0
  const barWidth = Math.max(2, Math.min(16, (band - 6) / 2 - 1))
  const xCenter = (index: number) => band * index + band / 2
  const buckets = points.map(bucketOf)
  const hovered = hover !== null ? points[hover] : null

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label="Grafik pendapatan dan pengeluaran">
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            <Axes ticks={ticks} y={y} innerWidth={innerWidth} buckets={buckets} granularity={granularity} xCenter={xCenter} />
            {hover !== null && <rect x={band * hover} y={0} width={band} height={innerHeight} className="fill-stone-100" />}
            {points.map((point, index) => {
              const center = xCenter(index)

              return (
                <g key={buckets[index]}>
                  {/* 2px surface gap between the pair: revenue ends 1px left of center, expenses starts 1px right. */}
                  <path d={barPath(center - 1 - barWidth, barWidth, y(0), y(point.revenue))} fill="var(--series-revenue)" />
                  <path d={barPath(center + 1, barWidth, y(0), y(point.expenses))} fill="var(--series-expenses)" />
                </g>
              )
            })}
            {points.map((_point, index) => (
              <rect
                key={`hit-${buckets[index]}`}
                x={band * index}
                y={0}
                width={band}
                height={innerHeight}
                fill="transparent"
                onMouseEnter={() => setHover(index)}
                onFocus={() => setHover(index)}
                tabIndex={-1}
              />
            ))}
          </g>
        </svg>
      )}
      {hovered && hover !== null && (
        <Tooltip x={MARGIN.left + xCenter(hover)} width={width}>
          <p className="mb-1 font-semibold text-foreground">{bucketTitle(bucketOf(hovered), granularity)}</p>
          <TooltipRow color="var(--series-revenue)" label="Pendapatan" value={formatRupiah(hovered.revenue)} />
          <TooltipRow color="var(--series-expenses)" label="Pengeluaran" value={formatRupiah(hovered.expenses)} />
          <div className="mt-1 border-t border-border pt-1">
            <TooltipRow label="Selisih" value={formatRupiah(hovered.revenue - hovered.expenses)} />
          </div>
        </Tooltip>
      )}
    </div>
  )
}

export function RevenueExpenseTable({ points, granularity }: RevenueExpenseChartProps) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
        <tr>
          <th className="py-2 text-left font-medium">{granularity === "month" ? "Bulan" : "Tanggal"}</th>
          <th className="py-2 text-right font-medium">Pendapatan</th>
          <th className="py-2 text-right font-medium">Pengeluaran</th>
          <th className="py-2 text-right font-medium">Selisih</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border tabular-nums">
        {points.map((point) => (
          <tr key={bucketOf(point)}>
            <td className="py-1.5">{bucketTitle(bucketOf(point), granularity)}</td>
            <td className="py-1.5 text-right">{formatRupiah(point.revenue)}</td>
            <td className="py-1.5 text-right">{formatRupiah(point.expenses)}</td>
            <td className={cn("py-1.5 text-right font-medium", point.revenue - point.expenses < 0 && "text-red-600")}>{formatRupiah(point.revenue - point.expenses)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

interface ProfitChartProps {
  points: ProfitPoint[]
  granularity: Granularity
}

/** Net profit over time: one 2px line with a crosshair and marker on hover. */
export function ProfitChart({ points, granularity }: ProfitChartProps) {
  const { ref, width } = useWidth()
  const [hover, setHover] = useState<number | null>(null)
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const values = points.map((point) => point.net_profit)
  const ticks = niceTicks(Math.min(...values, 0), Math.max(...values, 0))
  const [min, max] = [ticks[0], ticks[ticks.length - 1]]
  const y = (value: number) => innerHeight - ((value - min) / (max - min)) * innerHeight
  const step = points.length > 1 ? innerWidth / (points.length - 1) : 0
  const xAt = (index: number) => (points.length > 1 ? step * index : innerWidth / 2)
  const buckets = points.map(bucketOf)
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${xAt(index)},${y(point.net_profit)}`).join(" ")
  const hovered = hover !== null ? points[hover] : null

  const pick = (clientX: number, element: SVGRectElement) => {
    // The hit area starts half a step left of the first point.
    const offset = clientX - element.getBoundingClientRect().left - step / 2
    setHover(Math.min(points.length - 1, Math.max(0, Math.round(step > 0 ? offset / step : 0))))
  }

  return (
    <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={HEIGHT} role="img" aria-label="Grafik laba bersih">
          <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
            <Axes ticks={ticks} y={y} innerWidth={innerWidth} buckets={buckets} granularity={granularity} xCenter={xAt} />
            <path d={line} fill="none" stroke="var(--series-profit)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {hover !== null && (
              <g>
                <line x1={xAt(hover)} x2={xAt(hover)} y1={0} y2={innerHeight} stroke="var(--chart-zero)" strokeDasharray="3 3" />
                {/* 8px marker with a 2px surface ring. */}
                <circle cx={xAt(hover)} cy={y(points[hover].net_profit)} r={5} fill="var(--series-profit)" stroke="white" strokeWidth={2} />
              </g>
            )}
            <rect x={-step / 2} y={0} width={innerWidth + step} height={innerHeight} fill="transparent" onMouseMove={(event) => pick(event.clientX, event.currentTarget)} />
          </g>
        </svg>
      )}
      {hovered && hover !== null && (
        <Tooltip x={MARGIN.left + xAt(hover)} width={width}>
          <p className="mb-1 font-semibold text-foreground">{bucketTitle(bucketOf(hovered), granularity)}</p>
          <TooltipRow color="var(--series-profit)" label="Laba bersih" value={formatRupiah(hovered.net_profit)} />
          <TooltipRow label="Laba kotor" value={formatRupiah(hovered.gross_profit)} />
        </Tooltip>
      )}
    </div>
  )
}

export function ProfitTable({ points, granularity }: ProfitChartProps) {
  return (
    <table className="w-full text-sm">
      <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
        <tr>
          <th className="py-2 text-left font-medium">{granularity === "month" ? "Bulan" : "Tanggal"}</th>
          <th className="py-2 text-right font-medium">Laba kotor</th>
          <th className="py-2 text-right font-medium">Laba bersih</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border tabular-nums">
        {points.map((point) => (
          <tr key={bucketOf(point)}>
            <td className="py-1.5">{bucketTitle(bucketOf(point), granularity)}</td>
            <td className="py-1.5 text-right">{formatRupiah(point.gross_profit)}</td>
            <td className={cn("py-1.5 text-right font-medium", point.net_profit < 0 && "text-red-600")}>{formatRupiah(point.net_profit)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

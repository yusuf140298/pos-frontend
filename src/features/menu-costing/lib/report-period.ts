import type { ReportPeriod, ReportPeriodQuery } from "@/types/menu-costing"

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const monthFormatter = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" })
const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })

export function currentMonth(): string {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

/** Period from the URL: ?from=&to= (a range) or ?month= (default: this month). */
export function readPeriod(searchParams: URLSearchParams): { mode: "month" | "range"; month: string; from: string | null; to: string | null; query: ReportPeriodQuery } {
  const from = searchParams.get("from")
  const to = searchParams.get("to")
  const validFrom = from && DATE_PATTERN.test(from) ? from : null
  const validTo = to && DATE_PATTERN.test(to) && (!validFrom || to >= validFrom) ? to : null
  const monthParameter = searchParams.get("month")
  const month = monthParameter && MONTH_PATTERN.test(monthParameter) ? monthParameter : currentMonth()

  if (searchParams.get("mode") === "range") {
    return { mode: "range", month, from: validFrom, to: validTo, query: validFrom ? { start_date: validFrom, ...(validTo && { end_date: validTo }) } : { month } }
  }

  return { mode: "month", month, from: validFrom, to: validTo, query: { month } }
}

/** "1 Nov 2026 – 30 Nov 2026", or "November 2026" for a whole month. */
export function describePeriod(period: ReportPeriod | undefined): string | null {
  if (!period) {
    return null
  }

  const from = new Date(`${period.from}T00:00:00`)
  const to = new Date(`${period.to}T00:00:00`)
  const isWholeMonth = from.getDate() === 1 && to.getMonth() === from.getMonth() && new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate() === to.getDate()

  return isWholeMonth ? monthFormatter.format(from) : `${dayFormatter.format(from)} – ${dayFormatter.format(to)}`
}

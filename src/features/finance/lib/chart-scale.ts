import type { Granularity } from "@/types/finance"

const compactFormatter = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 })
const dayFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" })
const fullDayFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "long", year: "numeric" })
const monthFormatter = new Intl.DateTimeFormat("id-ID", { month: "short" })
const fullMonthFormatter = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" })

/** Axis label: 1250000 → "1,3 jt". */
export function formatCompact(value: number): string {
  return value === 0 ? "0" : compactFormatter.format(value)
}

function toDate(bucket: string, granularity: Granularity): Date {
  const [year, month, day] = bucket.split("-").map(Number)

  return new Date(year, (month || 1) - 1, granularity === "month" ? 1 : day || 1)
}

/** Short axis label of a bucket ("21 Nov" / "Nov"). */
export function bucketLabel(bucket: string, granularity: Granularity): string {
  return (granularity === "month" ? monthFormatter : dayFormatter).format(toDate(bucket, granularity))
}

/** Full tooltip / table label of a bucket. */
export function bucketTitle(bucket: string, granularity: Granularity): string {
  return (granularity === "month" ? fullMonthFormatter : fullDayFormatter).format(toDate(bucket, granularity))
}

/**
 * Rounded axis ticks covering [min, max] (always including 0), about `count` steps.
 * Steps are 1, 2 or 5 × 10^n so labels stay readable.
 */
export function niceTicks(min: number, max: number, count = 4): number[] {
  const low = Math.min(0, min)
  const high = Math.max(0, max)

  if (low === high) {
    return [0, 1]
  }

  const rough = (high - low) / count
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((candidate) => candidate >= rough) ?? 10 * magnitude
  const start = Math.floor(low / step) * step
  const end = Math.ceil(high / step) * step
  const ticks: number[] = []

  for (let value = start; value <= end + step / 2; value += step) {
    ticks.push(Math.round(value * 100) / 100)
  }

  return ticks
}

/** Every n-th bucket gets an x label so labels never collide. */
export function labelStride(bucketCount: number, innerWidth: number, minLabelWidth = 52): number {
  return Math.max(1, Math.ceil(bucketCount / Math.max(1, Math.floor(innerWidth / minLabelWidth))))
}

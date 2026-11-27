const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })

/** "081234567890" → "0812-3456-7890" for readability; other formats are returned as is. */
export function formatPhone(phone: string): string {
  if (!/^0\d{9,14}$/.test(phone)) {
    return phone
  }

  return phone.replace(/^(\d{4})(\d{4})(\d+)$/, "$1-$2-$3")
}

/** "2026-11-16" → "16 Nov 2026". Read as a calendar day, so no time zone shift can change it. */
export function formatCalendarDate(value: string | null): string | null {
  if (!value) {
    return null
  }

  const [year, month, day] = value.split("-").map(Number)

  if (!year || !month || !day) {
    return null
  }

  return dateFormatter.format(new Date(year, month - 1, day))
}

/** Today as Y-m-d in the browser's time zone (default join date). */
export function todayAsCalendarDate(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")

  return `${now.getFullYear()}-${month}-${day}`
}

const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short" })

/** ISO timestamp → "16 November 2026 pukul 14.30" in the browser's time zone. */
export function formatDateTime(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : dateTimeFormatter.format(date)
}

/**
 * Length of service from a Y-m-d start date until today, e.g. "2 tahun 3 bulan",
 * "5 bulan" or "Kurang dari 1 bulan". Null for a missing or future date.
 */
export function formatTenure(startDate: string | null | undefined, today: Date = new Date()): string | null {
  if (!startDate) {
    return null
  }

  const [year, month, day] = startDate.split("-").map(Number)

  if (!year || !month || !day) {
    return null
  }

  let months = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month)

  if (today.getDate() < day) {
    months -= 1
  }

  if (months < 0) {
    return null
  }

  if (months === 0) {
    return "Kurang dari 1 bulan"
  }

  const years = Math.floor(months / 12)
  const remainingMonths = months % 12

  return [years > 0 ? `${years} tahun` : null, remainingMonths > 0 ? `${remainingMonths} bulan` : null]
    .filter(Boolean)
    .join(" ")
}

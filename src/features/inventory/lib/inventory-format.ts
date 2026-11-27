const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })
const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })
const timeFormatter = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" })
const fullDateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" })

/** 1250.5 → "1.250,5" */
export function formatQuantity(value: number): string {
  return quantityFormatter.format(value)
}

/** ISO timestamp → { date: "20 Nov 2026", time: "10.30", full: "Jumat, 20 November 2026 pukul 10.30" } in the browser's zone. */
export function formatTransactionDate(value: string | null | undefined): { date: string; time: string; full: string } | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return null
  }

  return { date: dateFormatter.format(date), time: timeFormatter.format(date), full: fullDateTimeFormatter.format(date) }
}

const pad = (value: number) => String(value).padStart(2, "0")

/** Value for <input type="datetime-local"> (browser's zone, minutes precision). */
export function toDateTimeLocalValue(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/**
 * "2026-11-20T10:30" (browser's zone) → "2026-11-20T10:30:00+07:00", so the API stores the
 * exact moment whatever its own time zone is.
 */
export function dateTimeLocalToIso(value: string): string | null {
  const date = new Date(value)

  if (value === "" || Number.isNaN(date.getTime())) {
    return null
  }

  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? "+" : "-"
  const absolute = Math.abs(offsetMinutes)

  return `${toDateTimeLocalValue(date)}:00${sign}${pad(Math.floor(absolute / 60))}:${pad(absolute % 60)}`
}

/** Upper bound of decimal(15,2) used by the API for quantities and stock. */
export const MAX_QUANTITY = 9_999_999_999_999.99

/**
 * Parses what the user typed as a quantity ("12", "12,5", "12.5") into the API's decimal
 * string ("12.50"), or explains why it is not valid.
 */
export function parseQuantityInput(raw: string): { value: string; amount: number } | { error: string } {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".")

  if (normalized === "") {
    return { error: "Isi jumlah barang masuk." }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { error: /^\d+\.\d{3,}$/.test(normalized) ? "Maksimal 2 angka di belakang koma." : "Jumlah harus berupa angka." }
  }

  const amount = Number(normalized)

  if (amount <= 0) {
    return { error: "Jumlah harus lebih dari 0." }
  }

  if (amount > MAX_QUANTITY) {
    return { error: "Jumlah terlalu besar." }
  }

  return { value: amount.toFixed(2), amount }
}

/**
 * Parses a counted (physical) stock, which may be 0, into the API's decimal string.
 * Same format rules as parseQuantityInput.
 */
export function parseStockCountInput(raw: string): { value: string; amount: number } | { error: string } {
  const normalized = raw.trim().replace(/\s/g, "").replace(",", ".")

  if (normalized === "") {
    return { error: "Isi stok fisik hasil hitung." }
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return { error: /^\d+\.\d{3,}$/.test(normalized) ? "Maksimal 2 angka di belakang koma." : "Stok fisik harus berupa angka." }
  }

  const amount = Number(normalized)

  if (amount > MAX_QUANTITY) {
    return { error: "Stok fisik terlalu besar." }
  }

  return { value: amount.toFixed(2), amount }
}

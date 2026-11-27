import type { ApiError } from "@/types/api"

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const DECIMAL_PATTERN = /^\d+(\.\d{1,2})?$/

/** A Y-m-d URL value, or null. */
export function readDate(value: string | null): string | null {
  return value && DATE_PATTERN.test(value) ? value : null
}

/** A positive integer id URL value, or null. */
export function readId(value: string | null): number | null {
  const number = Number(value)

  return Number.isInteger(number) && number > 0 ? number : null
}

/** A non-negative decimal URL value ("12.5"), or null. */
export function readDecimal(value: string | null): string | null {
  return value && DECIMAL_PATTERN.test(value) ? value : null
}

/** Typed "12,5" / "12.5" → "12.5"; empty → null; anything else → undefined (invalid). */
export function parseDecimalInput(raw: string): string | null | undefined {
  const value = raw.trim().replace(",", ".")

  if (value === "") {
    return null
  }

  return DECIMAL_PATTERN.test(value) ? String(Number(value)) : undefined
}

/** Date as Y-m-d in the browser's time zone. */
export function toCalendarDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const periodFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })

/** "1 Nov 2026 – 20 Nov 2026", "Sejak 1 Nov 2026", or "Semua waktu". */
export function formatPeriod(startDate: string | null, endDate: string | null): string {
  const format = (value: string) => periodFormatter.format(new Date(`${value}T00:00:00`))

  if (startDate && endDate) {
    return startDate === endDate ? format(startDate) : `${format(startDate)} – ${format(endDate)}`
  }

  if (startDate) {
    return `Sejak ${format(startDate)}`
  }

  return endDate ? `Sampai ${format(endDate)}` : "Semua waktu"
}

const validationMessages: Record<string, string> = {
  end_date: "Tanggal akhir harus sama dengan atau setelah tanggal awal.",
  start_date: "Tanggal awal tidak valid.",
  max_stock: "Stok maksimum harus lebih besar atau sama dengan stok minimum.",
  min_stock: "Stok minimum tidak valid.",
  low_stock_threshold: "Isi batas stok menipis terlebih dahulu untuk menampilkan barang yang stoknya menipis.",
}

/** User-facing message for a failed report request. */
export function describeReportError(error: ApiError | null): string {
  if (!error) {
    return "Laporan tidak dapat dimuat."
  }

  if (error.status === 403) {
    return "Akun Anda tidak memiliki akses ke laporan ini."
  }

  if (error.status === 422) {
    const field = Object.keys(error.errors).find((key) => key in validationMessages)

    return field ? validationMessages[field] : "Filter laporan tidak valid. Periksa kembali isian filter."
  }

  if (error.status === null) {
    return "Server tidak merespons. Periksa koneksi Anda lalu coba lagi."
  }

  return error.message || "Laporan tidak dapat dimuat."
}

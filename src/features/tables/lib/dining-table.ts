import { isApiError } from "@/types/api"
import type { DiningTable } from "@/types/table"

/** StoreTableRequest::NUMBER_REGEX (the API uppercases the number first). */
export const TABLE_NUMBER_PATTERN = /^[A-Z0-9][A-Z0-9./_-]*$/
export const TABLE_NUMBER_MAX_LENGTH = 50
export const TABLE_NAME_MAX_LENGTH = 100
export const TABLE_DESCRIPTION_MAX_LENGTH = 1000
/** StoreTableRequest::MAX_CAPACITY */
export const MAX_CAPACITY = 1000

/** "T01 · Meja Jendela", or just the number when the table has no name. */
export function diningTableLabel(table: Pick<DiningTable, "table_number" | "name">): string {
  return table.name ? `${table.table_number} · ${table.name}` : table.table_number
}

/** The backend validates in English; the rules this form can trigger are shown in Indonesian. */
export function translateTableFieldError(field: string, message: string): string {
  if (field === "table_number" && /already been taken/i.test(message)) {
    return "Nomor meja ini sudah dipakai di area yang sama. Gunakan nomor lain atau pilih area lain."
  }

  if (field === "table_number" && /may only contain/i.test(message)) {
    return "Nomor meja hanya boleh huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi."
  }

  if (field === "table_area_id" && /(does not exist|inactive|invalid)/i.test(message)) {
    return "Area meja tidak ditemukan atau sudah nonaktif. Pilih area lain."
  }

  if (field === "capacity") {
    return `Kapasitas harus bilangan bulat 1–${MAX_CAPACITY}.`
  }

  if (/required/i.test(message)) {
    return "Wajib diisi."
  }

  if (/must not be greater than/i.test(message)) {
    return "Isian terlalu panjang."
  }

  return message
}

/** User-facing message for a failed create, update or delete request. */
export function describeTableError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return "Data meja tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      return "Meja ini sudah dipakai di transaksi atau sesi sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya."
    case 422:
      return "Periksa kembali isian Anda."
    default:
      return fallback
  }
}

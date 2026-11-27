import { isApiError } from "@/types/api"

/** StoreMenuCategoryRequest::CODE_REGEX, shared by every menu code (stored in uppercase). */
export const MENU_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]*$/
export const MENU_CODE_MESSAGE = "Kode hanya boleh huruf, angka, tanda hubung, dan garis bawah tanpa spasi, diawali huruf atau angka."
/** StoreMenuRequest::MAX_PRICE */
export const MAX_MENU_PRICE = 9_999_999_999_999.99
export const MAX_SORT_ORDER = 1_000_000
/** StoreMenuOptionGroupRequest::MAX_SELECTION */
export const MAX_SELECTION = 100

/**
 * The backend validates in English (APP_LOCALE=en). Messages the menu forms can trigger are
 * shown in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateMenuFieldError(field: string, message: string): string {
  if (field === "code") {
    if (/already (been taken|used)/i.test(message)) {
      return "Kode ini sudah dipakai. Gunakan kode lain."
    }

    if (/may only contain/i.test(message)) {
      return MENU_CODE_MESSAGE
    }
  }

  if (field === "menu_category_id" && /inactive|does not exist|invalid/i.test(message)) {
    return "Kategori menu tidak ditemukan atau sudah nonaktif. Pilih kategori lain."
  }

  if (field === "price" || field === "additional_price") {
    if (/decimal/i.test(message)) {
      return "Harga maksimal memiliki 2 angka di belakang koma."
    }

    return /negative|at least/i.test(message) ? "Harga tidak boleh negatif." : "Harga tidak valid."
  }

  if (field === "min_select") {
    if (/required group/i.test(message)) {
      return "Grup wajib harus memiliki minimal pilihan 1 atau lebih."
    }

    if (/optional group/i.test(message)) {
      return "Grup opsional harus memiliki minimal pilihan 0. Aktifkan \"Wajib dipilih\" bila pelanggan harus memilih."
    }
  }

  if (field === "max_select" && /less than/i.test(message)) {
    return "Maksimal pilihan tidak boleh lebih kecil dari minimal pilihan."
  }

  if (field === "image") {
    return /kilobytes|greater than/i.test(message) ? "Ukuran gambar maksimal 2 MB." : "Gambar harus berupa file PNG, JPG, JPEG, atau WEBP."
  }

  if (/option_group_ids/.test(field)) {
    return "Ada grup tambahan/pendukung yang sudah nonaktif atau dihapus. Muat ulang halaman lalu pilih lagi."
  }

  if (/required/i.test(message)) {
    return "Wajib diisi."
  }

  if (/must not be greater than/i.test(message)) {
    return "Isian terlalu panjang atau terlalu besar."
  }

  return message
}

/** User-facing message for a failed request outside of field validation. */
export function describeMenuError(error: unknown, entity: string, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return `Data ${entity} tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain.`
    case 409:
      return `${entity.charAt(0).toUpperCase()}${entity.slice(1)} ini masih digunakan sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya.`
    case 413:
      return "Ukuran file terlalu besar untuk diunggah."
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

/** Number from a 409 message such as 'still has 3 menu(s)' or 'is used by 2 menu(s)'. */
export function countFromConflict(error: unknown, noun: string): number | null {
  if (!isApiError(error) || error.status !== 409) {
    return null
  }

  const match = new RegExp(`(\\d+) ${noun}`, "i").exec(error.message)

  return match ? Number(match[1]) : null
}

/** Collapses inner whitespace like the backend (NormalizesWhitespace::squishInputs). */
export function squish(value: string): string {
  return value.trim().replace(/\s+/g, " ")
}

/** Sort order typed as text → integer (empty → 0). */
export function parseSortOrder(value: string): number {
  const number = Number(value)

  return Number.isInteger(number) && number >= 0 ? Math.min(number, MAX_SORT_ORDER) : 0
}

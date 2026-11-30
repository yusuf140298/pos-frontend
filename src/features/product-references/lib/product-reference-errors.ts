import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Rules these forms can trigger are shown
 * in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateReferenceFieldError(fieldLabel: string, message: string): string {
  if (/already been taken/i.test(message)) {
    return `${fieldLabel} sudah digunakan. Gunakan yang lain.`
  }

  if (/may only contain/i.test(message)) {
    return `${fieldLabel} hanya boleh berisi huruf, angka, tanda hubung, dan garis bawah tanpa spasi.`
  }

  if (/required/i.test(message)) {
    return `${fieldLabel} wajib diisi.`
  }

  if (/must not be greater than/i.test(message)) {
    return `${fieldLabel} terlalu panjang.`
  }

  return message
}

/** User-facing message for a failed create, update or delete request. */
export function describeReferenceError(error: unknown, label: string, fallback: string, usageNoun = "barang"): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return `Data ${label} tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain.`
    case 409:
      if (/item\(s\) of another inventory type/i.test(error.message)) {
        return `Jenis ${label} tidak bisa diubah karena masih dipakai ${usageNoun} jenis lain. Pindahkan ${usageNoun} itu ke kategori lain, atau pilih jenis Umum.`
      }

      return `${label.charAt(0).toUpperCase()}${label.slice(1)} ini masih dipakai oleh ${usageNoun} sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya.`
    case 422:
      return "Periksa kembali isian Anda."
    default:
      return fallback
  }
}

/** Number of using records from a 409 message, e.g. 'is still used by 3 product(s)'. */
export function usageCountFromConflict(error: unknown, pattern: RegExp): number | null {
  if (!isApiError(error) || error.status !== 409) {
    return null
  }

  const match = pattern.exec(error.message)

  return match ? Number(match[1]) : null
}

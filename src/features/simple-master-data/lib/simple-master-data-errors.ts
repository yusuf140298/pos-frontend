import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Rules this form can trigger are
 * shown in Indonesian; anything else falls back to the server message.
 */
export function translateNameError(message: string, label: string): string {
  if (/already been taken/i.test(message)) {
    return `Nama ${label} sudah digunakan. Gunakan nama lain.`
  }

  if (/required/i.test(message)) {
    return "Nama wajib diisi."
  }

  return message
}

/** User-facing message for a failed create, update or delete request. */
export function describeRequestError(error: unknown, label: string, fallback: string): string {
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
      return `Data ${label} ini masih digunakan oleh karyawan sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya.`
    case 422:
      return "Periksa kembali isian Anda."
    default:
      return fallback
  }
}

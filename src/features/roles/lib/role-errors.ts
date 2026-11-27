import { isApiError } from "@/types/api"

/** The backend validates in English (APP_LOCALE=en); known name errors are shown in Indonesian. */
export function translateRoleNameError(message: string): string {
  if (/already been taken/i.test(message)) {
    return "Nama role sudah digunakan. Gunakan nama lain."
  }

  if (/required/i.test(message)) {
    return "Nama role wajib diisi."
  }

  if (/must not be greater than/i.test(message)) {
    return "Nama role maksimal 100 karakter."
  }

  return message
}

/** User-facing message for a failed role request. */
export function describeRoleError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return "Role tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      return /protected/i.test(error.message)
        ? "Role sistem ini dilindungi dan tidak dapat diubah namanya atau dihapus."
        : "Role ini masih dipakai oleh user. Pindahkan user tersebut ke role lain terlebih dahulu."
    case 422:
      return "Ada hak akses yang tidak dikenali server. Muat ulang halaman lalu coba lagi."
    default:
      return fallback
  }
}

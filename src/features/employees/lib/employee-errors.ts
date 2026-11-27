import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Messages the employee form can trigger
 * are shown in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateEmployeeFieldError(field: string, message: string): string {
  if (/already been taken/i.test(message)) {
    return field === "nip" ? "NIP sudah digunakan karyawan lain." : "Email sudah digunakan karyawan lain."
  }

  if (field === "phone" && /mobile number|format is invalid/i.test(message)) {
    return "Gunakan nomor seluler Indonesia, contoh 081234567890."
  }

  if (field === "position_id" && /inactive|does not exist|invalid/i.test(message)) {
    return "Posisi tidak ditemukan atau sudah nonaktif. Pilih posisi lain."
  }

  if (field === "job_title_id" && /inactive|does not exist|invalid/i.test(message)) {
    return "Jabatan tidak ditemukan atau sudah nonaktif. Pilih jabatan lain."
  }

  if (field === "photo") {
    return /kilobytes|greater than/i.test(message)
      ? "Ukuran foto maksimal 2 MB."
      : "Foto harus berupa gambar PNG, JPG, JPEG, atau WEBP."
  }

  if (field === "email" && /valid email/i.test(message)) {
    return "Masukkan alamat email yang valid."
  }

  if (field === "join_date") {
    return "Tanggal bergabung tidak valid."
  }

  return message
}

/** User-facing message for a failed request outside of field validation. */
export function describeEmployeeError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return "Data karyawan tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      return "Karyawan ini masih memiliki akun user. Hapus akun user-nya terlebih dahulu."
    case 413:
      return "Ukuran file terlalu besar untuk diunggah."
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

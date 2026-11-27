import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Messages the user form can trigger are
 * shown in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateUserFieldError(field: string, message: string): string {
  if (field === "employee_id") {
    if (/already has a user account|has already been taken/i.test(message)) {
      return "Karyawan ini sudah memiliki akun user."
    }

    if (/status/i.test(message)) {
      return "Akun hanya dapat dibuat untuk karyawan berstatus aktif."
    }

    return "Pilih karyawan yang valid."
  }

  if (/already been taken/i.test(message)) {
    return field === "username" ? "Username sudah digunakan." : "Email sudah digunakan akun lain."
  }

  if (field === "username") {
    if (/may only contain/i.test(message)) {
      return "Username hanya boleh berisi huruf, angka, titik, tanda hubung, dan garis bawah."
    }

    if (/at least/i.test(message)) {
      return "Username minimal 3 karakter."
    }
  }

  if (field === "email" && /valid email/i.test(message)) {
    return "Masukkan alamat email yang valid."
  }

  if (field === "password") {
    if (/confirmation does not match/i.test(message)) {
      return "Konfirmasi kata sandi tidak sama."
    }

    if (/at least/i.test(message)) {
      return "Kata sandi minimal 8 karakter."
    }

    if (/uppercase and one lowercase/i.test(message)) {
      return "Kata sandi harus berisi huruf besar dan huruf kecil."
    }

    if (/one letter/i.test(message)) {
      return "Kata sandi harus berisi huruf."
    }

    if (/one number/i.test(message)) {
      return "Kata sandi harus berisi angka."
    }

    if (/data leak/i.test(message)) {
      return "Kata sandi ini pernah bocor di internet. Gunakan kata sandi lain."
    }
  }

  return message
}

/** User-facing message for a failed request outside of field validation. */
export function describeUserError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk tindakan ini. Akun Super Admin dan role Super Admin hanya dapat dikelola oleh Super Admin."
    case 404:
      return "Akun user tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      if (/own account/i.test(error.message)) {
        return "Anda tidak dapat menghapus akun Anda sendiri."
      }

      if (/last Super Admin/i.test(error.message)) {
        return "Harus ada minimal satu akun Super Admin. Tindakan ini akan menghapus Super Admin terakhir."
      }

      return error.message
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

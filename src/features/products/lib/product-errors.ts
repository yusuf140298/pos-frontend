import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Messages the product form can trigger
 * are shown in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateProductFieldError(field: string, message: string): string {
  if (field === "code") {
    if (/already been taken/i.test(message)) {
      return "Kode barang sudah digunakan barang lain."
    }

    if (/may only contain/i.test(message)) {
      return "Kode hanya boleh berisi huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi."
    }
  }

  if (field === "category_id" && /inactive|does not exist|invalid/i.test(message)) {
    return "Kategori tidak ditemukan atau sudah nonaktif. Pilih kategori lain."
  }

  if (field === "unit_id" && /inactive|does not exist|invalid/i.test(message)) {
    return "Satuan tidak ditemukan atau sudah nonaktif. Pilih satuan lain."
  }

  if (field === "price") {
    if (/decimal/i.test(message)) {
      return "Harga beli maksimal memiliki 2 angka di belakang koma."
    }

    if (/greater than|at least|must not be/i.test(message)) {
      return "Harga beli di luar batas yang diizinkan."
    }

    return "Harga beli tidak valid."
  }

  if (field === "image") {
    return /kilobytes|greater than/i.test(message)
      ? "Ukuran gambar maksimal 2 MB."
      : "Gambar harus berupa file PNG, JPG, JPEG, atau WEBP."
  }

  return message
}

/** User-facing message for a failed request outside of field validation. */
export function describeProductError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return "Data barang tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      return "Barang ini sudah dipakai di data lain (misalnya transaksi) sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya."
    case 413:
      return "Ukuran file terlalu besar untuk diunggah."
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

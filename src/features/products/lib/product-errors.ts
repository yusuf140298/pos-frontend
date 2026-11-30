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

  if (field === "category_id" && /is for (\w+) items and cannot be used/i.test(message)) {
    return "Kategori ini untuk jenis barang lain. Pilih kategori yang sesuai jenis barang atau kategori Umum."
  }

  if ((field === "purchase_unit_id" || field === "usage_unit_id") && /cannot be converted to the base unit/i.test(message)) {
    return "Satuan ini belum bisa dikonversi ke satuan dasar. Tambahkan konversi satuan di halaman Satuan Barang terlebih dahulu."
  }

  if ((field === "purchase_unit_id" || field === "usage_unit_id") && /Inventory assets have no/i.test(message)) {
    return "Barang inventaris tidak memakai satuan beli atau satuan pakai."
  }

  if ((field === "purchase_unit_id" || field === "usage_unit_id") && /inactive|does not exist/i.test(message)) {
    return "Satuan tidak ditemukan atau sudah nonaktif."
  }

  if (field === "unit_id" && /cannot be changed once the item has stock movements/i.test(message)) {
    return "Satuan dasar tidak bisa diganti karena barang sudah punya riwayat stok (jumlah dan biaya tercatat dalam satuan ini)."
  }

  if (field === "minimum_stock") {
    return "Stok minimum harus angka 0 atau lebih dengan maksimal 2 desimal."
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
      return translateProductConflict(error.message)
    case 413:
      return "Ukuran file terlalu besar untuk diunggah."
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

/** 409 messages of ProductService: type changes and deletes refused because of existing data. */
function translateProductConflict(message: string): string {
  if (/already has stock movements and cannot become an inventory asset/i.test(message)) {
    return "Barang ini sudah punya riwayat stok sehingga tidak bisa diubah menjadi barang inventaris. Buat barang inventaris baru sebagai gantinya."
  }

  if (/used by a recipe and cannot become an inventory asset/i.test(message)) {
    return "Barang ini dipakai di resep sehingga tidak bisa diubah menjadi barang inventaris."
  }

  if (/has registered assets and cannot become a raw material/i.test(message)) {
    return "Barang ini sudah punya aset terdaftar sehingga tidak bisa diubah menjadi bahan baku."
  }

  return "Barang ini sudah dipakai di data lain (transaksi, resep, riwayat biaya, atau aset) sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya."
}

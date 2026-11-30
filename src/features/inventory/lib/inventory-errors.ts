import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). Messages the stock-in and stock-out forms
 * can trigger are shown in Indonesian; anything unrecognised falls back to the server message.
 */
export function translateInventoryError(message: string): string {
  const stockMatch = /exceeds the available stock\. Current stock: ([\d.,]+)/i.exec(message)

  if (stockMatch) {
    return `Melebihi stok tersedia. Stok saat ini ${stockMatch[1]}.`
  }

  const equalMatch = /equals the current stock \(([\d.,]+)\)/i.exec(message)

  if (equalMatch) {
    return `Sama dengan stok sistem (${equalMatch[1]}), tidak ada yang disesuaikan.`
  }

  const increaseMatch = /INCREASE adjustment needs an actual stock above the current stock \(([\d.,]+)\)/i.exec(message)

  if (increaseMatch) {
    return `Penambahan stok butuh stok fisik di atas stok sistem (${increaseMatch[1]}).`
  }

  const decreaseMatch = /DECREASE adjustment needs an actual stock below the current stock \(([\d.,]+)\)/i.exec(message)

  if (decreaseMatch) {
    return `Pengurangan stok butuh stok fisik di bawah stok sistem (${decreaseMatch[1]}).`
  }

  if (/actual stock may not be negative/i.test(message)) {
    return "Stok fisik tidak boleh negatif."
  }

  if (/reason field is required/i.test(message)) {
    return "Isi alasan penyesuaian."
  }

  if (/adjustment type must be/i.test(message)) {
    return "Pilih jenis penyesuaian."
  }

  if (/does not exist or is inactive|selected .*product_id is invalid/i.test(message)) {
    return "Barang tidak ditemukan atau sudah nonaktif. Hapus dari daftar."
  }

  if (/only once per stock/i.test(message)) {
    return "Barang ini sudah ada di daftar."
  }

  if (/greater than 0/i.test(message)) {
    return "Jumlah harus lebih dari 0."
  }

  if (/decimal places/i.test(message)) {
    return "Maksimal 2 angka di belakang koma."
  }

  if (/exceed the maximum/i.test(message)) {
    return "Stok setelah ditambah akan melebihi batas maksimum."
  }

  if (/must be a number/i.test(message)) {
    return "Jumlah harus berupa angka."
  }

  if (/valid date/i.test(message)) {
    return "Tanggal transaksi tidak valid."
  }

  if (/is an inventory asset/i.test(message)) {
    return "Barang ini barang inventaris (aset), tidak punya stok. Catat di Aset Inventaris."
  }

  if (/cannot be converted to|unit .*convert/i.test(message)) {
    return "Satuan ini belum punya konversi ke satuan dasar barang. Tambahkan konversi satuan atau pilih satuan lain."
  }

  if (/less than 0.01|below 0.01/i.test(message)) {
    return "Jumlah terlalu kecil setelah dikonversi ke satuan dasar."
  }

  if (/unit cost field is required|unit_cost field is required/i.test(message)) {
    return "Isi harga beli untuk setiap barang."
  }

  if (/payment method field is required|payment_method field is required/i.test(message)) {
    return "Pilih metode pembayaran pembelian."
  }

  if (/selected purpose is invalid|purpose field is required/i.test(message)) {
    return "Pilih tujuan pengeluaran barang."
  }

  return message
}

/**
 * User-facing message for a failed save outside of field validation.
 *
 * @param documentLabel Lowercase document name, e.g. "barang masuk".
 */
export function describeInventoryError(error: unknown, documentLabel: string): string {
  const fallback = `${documentLabel.charAt(0).toUpperCase()}${documentLabel.slice(1)} gagal disimpan. Silakan coba lagi.`

  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return `${error.message} Data Anda masih ada; klik Simpan lagi. Stok tidak akan berubah dua kali.`
    case 403:
      return `Anda tidak memiliki izin untuk mencatat ${documentLabel}.`
    case 409:
      return `Transaksi dengan isi berbeda sudah tercatat dari pengiriman sebelumnya. Muat ulang halaman dan periksa riwayat ${documentLabel}.`
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

import { isApiError } from "@/types/api"

/**
 * The backend validates in English (APP_LOCALE=en). The rules of StorePromotionRequest are
 * shown in Indonesian; anything unrecognised falls back to the server message.
 */
const translations: Array<[RegExp, string]> = [
  [/end_at may not be earlier/i, "Tanggal selesai tidak boleh sebelum tanggal mulai."],
  [/discount_type is required/i, "Pilih jenis potongan (persen atau nominal)."],
  [/discount_value is required/i, "Isi besar potongan."],
  [/percentage discount may not exceed 100/i, "Potongan persen maksimal 100%."],
  [/(discount_type|discount_value|bundle_price) is not used/i, "Isian ini tidak dipakai untuk jenis promosi yang dipilih."],
  [/bundle_price is required/i, "Isi harga paket."],
  [/same menu appears twice/i, "Menu yang sama dipilih dua kali pada peran yang sama."],
  [/ORDER_DISCOUNT promotions apply to the whole order/i, "Diskon transaksi berlaku untuk seluruh pesanan, tanpa memilih menu."],
  [/only accept/i, "Menu yang dipilih tidak sesuai dengan jenis promosi."],
  [/DISCOUNT promotion needs at least one BUY/i, "Pilih minimal satu menu yang didiskon."],
  [/BUNDLE needs at least 2 units/i, "Paket harus berisi minimal 2 porsi (misalnya 2 menu, atau 1 menu dengan jumlah 2)."],
  [/BOGO promotion needs at least one BUY item and one GET/i, "Pilih minimal satu menu yang dibeli dan satu menu gratis."],
  [/All BUY items must share one quantity/i, "Semua menu yang dibeli harus memakai jumlah yang sama, begitu juga menu gratis."],
  [/operator of/i, "Operator syarat tidak sesuai."],
  [/amount of at least 0/i, "Isi nominal 0 atau lebih (maks. 2 angka desimal)."],
  [/whole number of at least 1/i, "Isi bilangan bulat minimal 1."],
  [/id of an existing menu category/i, "Kategori menu tidak ditemukan."],
  [/id of an existing menu/i, "Menu tidak ditemukan."],
  [/end_time must be after start_time/i, "Jam selesai harus setelah jam mulai (di hari yang sama)."],
  [/day of week must be/i, "Pilih hari Senin–Minggu."],
  [/selected menu does not exist/i, "Menu tidak ditemukan."],
  [/already been taken/i, "Kode promo ini sudah dipakai promosi lain."],
  [/may only contain/i, "Kode hanya boleh huruf, angka, tanda hubung, dan garis bawah tanpa spasi."],
  [/must be greater than 0/i, "Isi angka lebih dari 0."],
  [/must be at least/i, "Angka terlalu kecil."],
  [/must not be greater than/i, "Angka atau teks terlalu besar."],
  [/decimal/i, "Maksimal 2 angka di belakang koma."],
  [/is required/i, "Wajib diisi."],
]

export function translatePromotionError(message: string): string {
  return translations.find(([pattern]) => pattern.test(message))?.[1] ?? message
}

const reasonTranslations: Array<[RegExp, (match: RegExpExecArray) => string]> = [
  [/^Cannot be combined with: (.+?)\.?$/i, (match) => `Tidak bisa digabung dengan: ${match[1]}.`],
  [/Only one order discount/i, () => "Hanya satu diskon transaksi yang berlaku per transaksi."],
  [/Promotion code not found/i, () => "Kode promo tidak ditemukan."],
  [/no menu from the required category/i, () => "Belum ada menu dari kategori yang disyaratkan."],
  [/required menu is not in the cart/i, () => "Menu yang disyaratkan belum ada di pesanan."],
  [/customer has reached the usage limit/i, () => "Pelanggan sudah mencapai batas pemakaian promosi ini."],
  [/subtotal must be at least ([\d.]+)/i, (match) => `Subtotal minimal ${Number(match[1]).toLocaleString("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 })}.`],
  [/must contain at least (\d+) item/i, (match) => `Pesanan minimal berisi ${match[1]} porsi.`],
  [/gives no discount for this cart/i, () => "Promosi tidak memberi potongan untuk pesanan ini."],
  [/per-customer limit and needs a customer/i, () => "Promosi ini dibatasi per pelanggan, jadi transaksi harus mencatat pelanggan."],
  [/has expired/i, () => "Periode promosi sudah berakhir."],
  [/has not started yet/i, () => "Promosi belum dimulai."],
  [/reached its usage limit/i, () => "Kuota promosi sudah habis."],
  [/is inactive/i, () => "Promosi sedang nonaktif."],
  [/not available at this day or time/i, () => "Promosi tidak berlaku pada hari atau jam ini."],
  [/selected menu does not exist or is not available/i, () => "Menu tidak ada, nonaktif, atau sedang habis."],
  [/option may be chosen only once/i, () => "Satu pilihan hanya boleh dipilih sekali per menu."],
  [/Option \d+ is not available for this menu/i, () => "Ada pilihan tambahan yang tidak tersedia untuk menu ini."],
]

/** Reasons from the promotion engine (not applied / invalid code / cart lines) in Indonesian. */
export function translateReason(reason: string): string {
  for (const [pattern, render] of reasonTranslations) {
    const match = pattern.exec(reason)

    if (match) {
      return render(match)
    }
  }

  return reason
}

/** User-facing message for a failed request outside of field validation. */
export function describePromotionError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  switch (error.status) {
    case null:
      return error.message
    case 403:
      return "Anda tidak memiliki izin untuk melakukan tindakan ini."
    case 404:
      return "Promosi tidak ditemukan. Mungkin sudah dihapus oleh pengguna lain."
    case 409:
      return "Promosi ini sudah pernah dipakai di transaksi sehingga tidak dapat dihapus. Nonaktifkan sebagai gantinya."
    case 422:
      return "Periksa kembali isian yang ditandai."
    default:
      return fallback
  }
}

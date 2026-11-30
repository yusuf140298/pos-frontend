import { translatePosMessage } from "@/features/pos/lib/pos-messages"
import { isApiError } from "@/types/api"
import type { MenuCostStatus } from "@/types/menu-costing"
import type { RecipeStatus } from "@/types/recipe"

export const recipeStatuses: Record<RecipeStatus, { label: string; className: string; hint: string }> = {
  DRAFT: { label: "Draft", className: "bg-stone-100 text-stone-700 ring-stone-200", hint: "Masih disusun, belum dipakai kasir." },
  ACTIVE: { label: "Aktif", className: "bg-emerald-50 text-emerald-700 ring-emerald-200", hint: "Dipakai untuk HPP penjualan mulai tanggal berlakunya." },
  INACTIVE: { label: "Nonaktif", className: "bg-amber-50 text-amber-800 ring-amber-200", hint: "Tidak dipakai lagi, bisa diaktifkan kembali." },
  ARCHIVED: { label: "Diarsipkan", className: "bg-stone-100 text-stone-500 ring-stone-200", hint: "Disimpan untuk riwayat HPP saja." },
}

export const costStatuses: Record<MenuCostStatus, { label: string; className: string }> = {
  COSTED: { label: "Lengkap", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  INCOMPLETE_COST: { label: "Biaya belum lengkap", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  MISSING_RECIPE: { label: "Belum ada resep", className: "bg-red-50 text-red-700 ring-red-200" },
}

/** Backend messages of the recipe, costing and report endpoints, in Indonesian. */
const translations: Array<[RegExp, string]> = [
  [/recipe to copy belongs to another menu/i, "Resep yang disalin milik menu lain."],
  [/needs at least one ingredient/i, "Resep membutuhkan minimal satu bahan."],
  [/can only take effect today or later/i, "Tanggal berlaku paling cepat hari ini. Penjualan lama tetap memakai resep sebelumnya."],
  [/expiry date must be on or after/i, "Tanggal berakhir harus sama atau setelah tanggal berlaku."],
  [/Only a draft or inactive recipe can be activated/i, "Hanya resep draft atau nonaktif yang bisa diaktifkan."],
  [/Version (\d+) is scheduled from ([\d-]+)/i, "Ada versi lain yang dijadwalkan berlaku lebih dulu. Nonaktifkan versi itu dulu."],
  [/Only an active recipe can be deactivated/i, "Hanya resep aktif yang bisa dinonaktifkan."],
  [/already in the recipe/i, "Bahan ini sudah ada di resep."],
  [/ingredient must be an active product/i, "Bahan harus barang yang aktif."],
  [/may appear only once per recipe/i, "Setiap bahan hanya boleh muncul sekali."],
  [/quantity must be greater than 0/i, "Jumlah harus lebih dari 0."],
  [/preparation loss must be between/i, "Susut persiapan harus antara 0 dan 99,99%."],
  [/cannot be converted to the product's stock unit/i, "Satuan ini tidak bisa dikonversi ke satuan stok barang. Tambahkan konversi satuan di Master Inventory › Satuan, atau pilih satuan lain."],
  [/archived recipe cannot be changed/i, "Resep yang diarsipkan tidak bisa diubah."],
  [/has been used by sales or consumptions and is locked/i, "Resep ini sudah dipakai penjualan sehingga terkunci. Buat versi baru untuk mengubahnya."],
  [/Recipe item not found/i, "Bahan sudah tidak ada di resep."],
  [/ingredient product is missing or inactive/i, "Barang bahan tidak ditemukan atau nonaktif."],
  [/No unit conversion between the recipe unit and the stock unit/i, "Belum ada konversi dari satuan resep ke satuan stok."],
  [/ingredient has no cost yet/i, "Bahan belum punya harga modal (belum ada barang masuk berharga atau nilai awal)."],
  [/recipe has no ingredients/i, "Resep belum punya bahan."],
  [/menu has no recipe in effect today/i, "Menu belum punya resep yang berlaku hari ini."],
]

export function translateRecipeMessage(message: string): string {
  const match = translations.find(([pattern]) => pattern.test(message))

  return match ? match[1] : translatePosMessage(message)
}

/** User-facing message for a failed recipe / costing request. */
export function describeRecipeError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  if (error.status === null) {
    return "Server tidak merespons. Periksa koneksi lalu coba lagi."
  }

  if (error.status === 403) {
    return "Akun Anda tidak memiliki izin untuk tindakan ini."
  }

  if (error.status === 404) {
    return "Data tidak ditemukan atau sudah dihapus."
  }

  if (error.status >= 500) {
    return "Terjadi kesalahan di server. Silakan coba lagi nanti."
  }

  return translateRecipeMessage(Object.values(error.errors)[0]?.[0] ?? error.message ?? fallback)
}

const percentFormatter = new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 })

/** 35.5 → "35,50%"; null (unknown, e.g. incomplete cost) → "—". */
export function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : `${percentFormatter.format(value)}%`
}

/** Up to four decimals, Indonesian separators: 0.125 → "0,125". */
export function formatRecipeQuantity(value: number | null | undefined): string {
  return value === null || value === undefined ? "—" : quantityFormatter.format(value)
}

/**
 * Converts a decimal typed by the user to the API format: "1,5" → "1.5", "1.250,5" → "1250.5";
 * without a comma a dot is the decimal separator ("0.25" → "0.25").
 */
export function toDecimalString(raw: string): string {
  const value = raw.trim().replace(/\s/g, "")

  return value.includes(",") ? value.replace(/\./g, "").replace(",", ".") : value
}

/** The decimal as a number, or null when it is not a plain non-negative decimal with ≤ `decimals` places. */
export function parseDecimal(raw: string, decimals: number): number | null {
  const value = toDecimalString(raw)

  return new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`).test(value) ? Number(value) : null
}

/** API decimal (1.5) → input value ("1,5"). */
export function toDecimalInput(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : String(value).replace(".", ",")
}

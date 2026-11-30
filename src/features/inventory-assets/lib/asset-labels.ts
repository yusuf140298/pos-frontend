import { isApiError } from "@/types/api"
import type { AssetCondition, AssetLogEvent } from "@/types/asset"

/** App\Enums\AssetCondition labels (same wording as condition_label). */
export const assetConditions: Record<AssetCondition, { label: string; className: string }> = {
  NEW: { label: "Baru", className: "bg-sky-50 text-sky-700 ring-sky-200" },
  GOOD: { label: "Baik", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  NEEDS_REPAIR: { label: "Perlu perbaikan", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  DAMAGED: { label: "Rusak", className: "bg-red-50 text-red-700 ring-red-200" },
  DISPOSED: { label: "Dihapuskan", className: "bg-stone-100 text-stone-500 ring-stone-200" },
}

/** Conditions that can be set by a form (DISPOSED only through dispose). */
export const editableConditions: Array<Exclude<AssetCondition, "DISPOSED">> = ["NEW", "GOOD", "NEEDS_REPAIR", "DAMAGED"]

export const assetLogEvents: Record<AssetLogEvent, string> = {
  REGISTERED: "Didaftarkan",
  MOVED: "Dipindahkan",
  CONDITION_CHANGED: "Kondisi berubah",
  UPDATED: "Data diubah",
  MAINTENANCE: "Perawatan",
  DISPOSED: "Dihapuskan",
}

const translations: Array<[RegExp, string]> = [
  [/is a raw material; only INVENTORY_ASSET items/i, "Barang ini bahan baku. Hanya barang inventaris yang bisa didaftarkan sebagai aset (bahan baku dicatat lewat barang masuk)."],
  [/selected item does not exist or is inactive/i, "Barang tidak ditemukan atau sudah nonaktif."],
  [/disposal date cannot be before the acquisition date/i, "Tanggal penghapusan tidak boleh sebelum tanggal perolehan."],
  [/has history and cannot be deleted/i, "Aset ini sudah punya riwayat sehingga tidak bisa dihapus. Hapuskan (dispose) aset sebagai gantinya."],
  [/has been disposed and cannot be changed/i, "Aset ini sudah dihapuskan dan tidak bisa diubah lagi."],
  [/must be a posted ASSET_PURCHASE expense/i, "Pengeluaran harus berjenis pembelian aset dan sudah diposting."],
  [/would cost more than the expense amount/i, "Total aset yang terhubung ke pengeluaran ini melebihi nominal pengeluarannya."],
  [/inventory code has already been taken|already been taken/i, "Kode inventaris sudah dipakai aset lain."],
  [/before or equal to today|must be a date before or equal to today/i, "Tanggal tidak boleh di masa depan."],
  [/salvage value/i, "Nilai sisa tidak boleh melebihi harga perolehan."],
]

export function translateAssetMessage(message: string): string {
  return translations.find(([pattern]) => pattern.test(message))?.[1] ?? message
}

export function describeAssetError(error: unknown, fallback: string): string {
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
    return "Aset tidak ditemukan atau sudah dihapus."
  }

  if (error.status >= 500) {
    return "Terjadi kesalahan di server. Silakan coba lagi nanti."
  }

  return translateAssetMessage(Object.values(error.errors)[0]?.[0] ?? error.message ?? fallback)
}

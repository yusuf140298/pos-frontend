import { ArrowLeftRight, CalendarX, CircleHelp, Gift, PackageX, SearchX, Wrench, type LucideIcon } from "lucide-react"

import type { StockOutPurpose } from "@/types/inventory"

interface StockOutPurposeDefinition {
  value: StockOutPurpose
  /** Same wording as App\Enums\StockOutPurpose::label() on the backend. */
  label: string
  description: string
  icon: LucideIcon
  /** Badge colours: losses are red/amber, planned use is neutral. */
  badgeClassName: string
  /** Expense account debited for the goods' value (config accounting.stock_out_accounts). */
  account: string
}

/** Display metadata for App\Enums\StockOutPurpose, in form order. */
export const stockOutPurposes: StockOutPurposeDefinition[] = [
  {
    value: "internal_use",
    label: "Pemakaian internal",
    description: "Dipakai untuk operasional toko, misalnya bahan habis pakai. Bukan untuk produksi menu (itu tercatat otomatis lewat kasir).",
    icon: Wrench,
    badgeClassName: "bg-sky-50 text-sky-700 ring-sky-200",
    account: "Beban Pemakaian Bahan Non-Penjualan",
  },
  {
    value: "damaged",
    label: "Barang rusak",
    description: "Rusak atau cacat sehingga tidak bisa dipakai.",
    icon: PackageX,
    badgeClassName: "bg-red-50 text-red-700 ring-red-200",
    account: "Beban Selisih dan Kerusakan Persediaan",
  },
  {
    value: "expired",
    label: "Kedaluwarsa",
    description: "Melewati tanggal kedaluwarsa.",
    icon: CalendarX,
    badgeClassName: "bg-orange-50 text-orange-700 ring-orange-200",
    account: "Beban Selisih dan Kerusakan Persediaan",
  },
  {
    value: "lost",
    label: "Barang hilang",
    description: "Hilang atau selisih saat dihitung.",
    icon: SearchX,
    badgeClassName: "bg-amber-50 text-amber-800 ring-amber-200",
    account: "Beban Selisih dan Kerusakan Persediaan",
  },
  {
    value: "sample_promotion",
    label: "Sampel/promosi",
    description: "Dibagikan sebagai sampel, hadiah, atau promosi.",
    icon: Gift,
    badgeClassName: "bg-violet-50 text-violet-700 ring-violet-200",
    account: "Beban Operasional Lainnya",
  },
  {
    value: "transfer",
    label: "Pemindahan barang",
    description: "Dipindahkan ke lokasi atau cabang lain.",
    icon: ArrowLeftRight,
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    account: "Beban Operasional Lainnya",
  },
  {
    value: "other",
    label: "Lainnya",
    description: "Alasan lain; jelaskan di catatan.",
    icon: CircleHelp,
    badgeClassName: "bg-stone-100 text-stone-700 ring-stone-200",
    account: "Beban Operasional Lainnya",
  },
]

export function stockOutPurposeDefinition(purpose: StockOutPurpose): StockOutPurposeDefinition {
  return stockOutPurposes.find((definition) => definition.value === purpose) ?? stockOutPurposes[stockOutPurposes.length - 1]
}

export function isStockOutPurpose(value: string | null): value is StockOutPurpose {
  return stockOutPurposes.some((definition) => definition.value === value)
}

import { ArrowLeftRight, CircleHelp, Gift, PackageX, SearchX, Wrench, type LucideIcon } from "lucide-react"

import type { StockOutPurpose } from "@/types/inventory"

interface StockOutPurposeDefinition {
  value: StockOutPurpose
  /** Same wording as App\Enums\StockOutPurpose::label() on the backend. */
  label: string
  description: string
  icon: LucideIcon
  /** Badge colours: losses are red/amber, planned use is neutral. */
  badgeClassName: string
}

/** Display metadata for App\Enums\StockOutPurpose, in form order. */
export const stockOutPurposes: StockOutPurposeDefinition[] = [
  {
    value: "internal_use",
    label: "Pemakaian internal",
    description: "Dipakai untuk operasional toko, misalnya bahan habis pakai.",
    icon: Wrench,
    badgeClassName: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  {
    value: "damaged",
    label: "Barang rusak",
    description: "Rusak, cacat, atau kedaluwarsa sehingga tidak bisa dipakai.",
    icon: PackageX,
    badgeClassName: "bg-red-50 text-red-700 ring-red-200",
  },
  {
    value: "lost",
    label: "Barang hilang",
    description: "Hilang atau selisih saat dihitung.",
    icon: SearchX,
    badgeClassName: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  {
    value: "sample_promotion",
    label: "Sampel/promosi",
    description: "Dibagikan sebagai sampel, hadiah, atau promosi.",
    icon: Gift,
    badgeClassName: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  {
    value: "transfer",
    label: "Pemindahan barang",
    description: "Dipindahkan ke lokasi atau cabang lain.",
    icon: ArrowLeftRight,
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  {
    value: "other",
    label: "Lainnya",
    description: "Alasan lain; jelaskan di catatan.",
    icon: CircleHelp,
    badgeClassName: "bg-stone-100 text-stone-700 ring-stone-200",
  },
]

export function stockOutPurposeDefinition(purpose: StockOutPurpose): StockOutPurposeDefinition {
  return stockOutPurposes.find((definition) => definition.value === purpose) ?? stockOutPurposes[stockOutPurposes.length - 1]
}

export function isStockOutPurpose(value: string | null): value is StockOutPurpose {
  return stockOutPurposes.some((definition) => definition.value === value)
}

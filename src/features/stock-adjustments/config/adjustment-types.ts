import { TrendingDown, TrendingUp, type LucideIcon } from "lucide-react"

import type { StockAdjustmentType } from "@/types/inventory"

interface AdjustmentTypeDefinition {
  value: StockAdjustmentType
  /** Same wording as App\Enums\StockAdjustmentType::label(). */
  label: string
  description: string
  icon: LucideIcon
  badgeClassName: string
  /** Sign of the adjustment quantity in tables. */
  sign: "+" | "−"
}

/** Display metadata for App\Enums\StockAdjustmentType. */
export const adjustmentTypes: AdjustmentTypeDefinition[] = [
  {
    value: "INCREASE",
    label: "Penambahan stok",
    description: "Stok fisik lebih banyak dari stok di sistem.",
    icon: TrendingUp,
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    sign: "+",
  },
  {
    value: "DECREASE",
    label: "Pengurangan stok",
    description: "Stok fisik lebih sedikit dari stok di sistem.",
    icon: TrendingDown,
    badgeClassName: "bg-red-50 text-red-700 ring-red-200",
    sign: "−",
  },
]

export function adjustmentTypeDefinition(type: StockAdjustmentType): AdjustmentTypeDefinition {
  return adjustmentTypes.find((definition) => definition.value === type) ?? adjustmentTypes[0]
}

export function isAdjustmentType(value: string | null): value is StockAdjustmentType {
  return value === "INCREASE" || value === "DECREASE"
}

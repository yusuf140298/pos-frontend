import { PackageMinus, PackagePlus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react"

import type { StockMovementReferenceType, StockMovementType } from "@/types/inventory"

interface MovementTypeDefinition {
  value: StockMovementType
  /** Same wording as App\Enums\StockMovementType::label(). */
  label: string
  shortLabel: string
  icon: LucideIcon
  badgeClassName: string
}

/** Display metadata for App\Enums\StockMovementType. */
export const movementTypes: MovementTypeDefinition[] = [
  { value: "STOCK_IN", label: "Barang masuk", shortLabel: "Masuk", icon: PackagePlus, badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  { value: "STOCK_OUT", label: "Barang keluar", shortLabel: "Keluar", icon: PackageMinus, badgeClassName: "bg-red-50 text-red-700 ring-red-200" },
  {
    value: "ADJUSTMENT_IN",
    label: "Penyesuaian stok (bertambah)",
    shortLabel: "Penyesuaian +",
    icon: TrendingUp,
    badgeClassName: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  {
    value: "ADJUSTMENT_OUT",
    label: "Penyesuaian stok (berkurang)",
    shortLabel: "Penyesuaian −",
    icon: TrendingDown,
    badgeClassName: "bg-amber-50 text-amber-800 ring-amber-200",
  },
]

export function movementTypeDefinition(type: StockMovementType): MovementTypeDefinition {
  return movementTypes.find((definition) => definition.value === type) ?? movementTypes[0]
}

export function isMovementType(value: string | null): value is StockMovementType {
  return movementTypes.some((definition) => definition.value === value)
}

const referenceRoutes: Record<StockMovementReferenceType, { path: string; permission: string }> = {
  stock_in: { path: "/stock-ins", permission: "stock_ins.view" },
  stock_out: { path: "/stock-outs", permission: "stock_outs.view" },
  stock_adjustment: { path: "/stock-adjustments", permission: "stock_adjustments.view" },
}

/** Detail page of the document that caused a movement, with the permission needed to open it. */
export function movementReferenceRoute(referenceType: string, referenceId: number): { href: string; permission: string } | null {
  const route = referenceRoutes[referenceType as StockMovementReferenceType]

  return route ? { href: `${route.path}/${referenceId}`, permission: route.permission } : null
}

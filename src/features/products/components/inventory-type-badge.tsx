import { inventoryTypes } from "@/features/products/lib/inventory-types"
import { cn } from "@/lib/utils"
import type { InventoryType } from "@/types/product"

export function InventoryTypeBadge({ type, className }: { type: InventoryType; className?: string }) {
  const info = inventoryTypes[type]
  const Icon = info.icon

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", info.className, className)}>
      <Icon className="size-3" aria-hidden="true" />
      {info.label}
    </span>
  )
}

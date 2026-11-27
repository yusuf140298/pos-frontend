import { stockOutPurposeDefinition } from "@/features/stock-outs/config/stock-out-purposes"
import { cn } from "@/lib/utils"
import type { StockOutPurpose } from "@/types/inventory"

/** Purpose pill with an icon and text, so the meaning never depends on colour alone. */
export function StockOutPurposeBadge({ purpose, label }: { purpose: StockOutPurpose; label?: string }) {
  const definition = stockOutPurposeDefinition(purpose)
  const Icon = definition.icon

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        definition.badgeClassName,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {label ?? definition.label}
    </span>
  )
}

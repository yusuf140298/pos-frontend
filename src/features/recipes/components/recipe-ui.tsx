import type { ReactNode } from "react"
import { CircleAlert, CircleCheck } from "lucide-react"

import { formatPercent, formatRecipeQuantity, recipeStatuses, translateRecipeMessage, costStatuses } from "@/features/recipes/lib/recipe-labels"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { MenuCostStatus } from "@/types/menu-costing"
import type { RecipeCost, RecipeStatus } from "@/types/recipe"

const pillClassName = "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset"

export function RecipeStatusPill({ status }: { status: RecipeStatus }) {
  const info = recipeStatuses[status]

  return (
    <span title={info.hint} className={cn(pillClassName, info.className)}>
      {info.label}
    </span>
  )
}

export function CostStatusPill({ status }: { status: MenuCostStatus }) {
  const info = costStatuses[status]

  return <span className={cn(pillClassName, info.className)}>{info.label}</span>
}

/** Rupiah, or a dash with a reason when the backend could not value it (never shown as 0). */
export function MoneyOrMissing({ value, missingLabel = "Belum lengkap" }: { value: number | null | undefined; missingLabel?: string }) {
  if (value === null || value === undefined) {
    return <span className="text-xs font-medium text-amber-700">{missingLabel}</span>
  }

  return <span className="tabular-nums">{formatRupiah(value)}</span>
}

/** Backend warnings (translated), e.g. an ingredient without cost. */
export function CostWarnings({ warnings, className }: { warnings: string[]; className?: string }) {
  if (warnings.length === 0) {
    return null
  }

  return (
    <div role="status" className={cn("flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900", className)}>
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <ul className="space-y-1">
        {warnings.map((warning) => (
          <li key={warning}>{translateRecipeMessage(warning)}</li>
        ))}
      </ul>
    </div>
  )
}

function Metric({ label, children, hint, tone }: { label: string; children: ReactNode; hint?: string; tone?: "brand" | "negative" }) {
  return (
    <div className={cn("min-w-0 rounded-xl border px-3.5 py-3", tone === "brand" ? "border-brand/30 bg-brand-light/40" : tone === "negative" ? "border-red-200 bg-red-50/60" : "border-border bg-card")}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold tracking-tight text-foreground tabular-nums">{children}</p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

/**
 * Summary figures of a cost calculation, exactly as the backend returned them. When an
 * ingredient has no cost the totals are null: the known part is shown as a lower bound.
 */
export function RecipeCostSummary({ cost }: { cost: RecipeCost }) {
  const portions = formatRecipeQuantity(cost.quantity)

  return (
    <div className="space-y-3">
      <p className={cn("flex items-center gap-2 text-sm font-medium", cost.complete ? "text-emerald-700" : "text-amber-800")}>
        {cost.complete ? <CircleCheck className="size-4" aria-hidden="true" /> : <CircleAlert className="size-4" aria-hidden="true" />}
        {cost.complete ? "Semua bahan sudah punya harga modal." : "Biaya belum lengkap: ada bahan tanpa harga modal atau tanpa konversi satuan."}
      </p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Metric label="HPP per porsi" tone="brand" hint={cost.complete ? undefined : `Minimal ${formatRupiah(cost.known_cost_per_unit)} (bahan yang diketahui)`}>
          <MoneyOrMissing value={cost.cost_per_unit} />
        </Metric>
        <Metric label={`Total HPP (${portions} porsi)`}>
          <MoneyOrMissing value={cost.total_cost} />
        </Metric>
        <Metric label="Food cost" hint={`Harga jual ${formatRupiah(cost.selling_price)}`}>
          {formatPercent(cost.food_cost_percentage)}
        </Metric>
        <Metric label="Gross margin" hint={cost.gross_profit_per_unit !== null ? `Laba kotor ${formatRupiah(cost.gross_profit_per_unit)} / porsi` : undefined} tone={cost.gross_profit_per_unit !== null && cost.gross_profit_per_unit < 0 ? "negative" : undefined}>
          {formatPercent(cost.gross_margin_percentage)}
        </Metric>
      </div>
    </div>
  )
}

const headClassName = "h-10 bg-stone-50 px-3 text-left text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

/** Ingredient rows of a cost calculation: requirement, stock-unit quantity, unit cost and cost. */
export function RecipeCostTable({ cost }: { cost: RecipeCost }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border scrollbar-thin">
      <table className="w-full min-w-200 text-sm">
        <thead>
          <tr>
            <th className={cn(headClassName, "pl-4")}>Bahan</th>
            <th className={cn(headClassName, "text-right")}>Kebutuhan</th>
            <th className={cn(headClassName, "text-right")}>Susut</th>
            <th className={cn(headClassName, "text-right")}>Dalam satuan stok</th>
            <th className={cn(headClassName, "text-right")}>Harga / satuan stok</th>
            <th className={cn(headClassName, "text-right")}>Biaya / porsi</th>
            <th className={cn(headClassName, "pr-4 text-right")}>Total biaya</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {cost.items.map((row) => (
            <tr key={row.product_id} className={cn(row.warnings.length > 0 && "bg-amber-50/40")}>
              <td className="px-3 py-2.5 pl-4">
                <p className="font-medium text-foreground">{row.product_name ?? `Barang #${row.product_id}`}</p>
                <p className="text-xs text-muted-foreground">
                  {row.product_code && <span className="font-mono">{row.product_code}</span>}
                  {row.warnings.length > 0 && <span className="text-amber-800"> · {row.warnings.map(translateRecipeMessage).join(" ")}</span>}
                </p>
              </td>
              <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                {formatRecipeQuantity(row.required_quantity)} {row.recipe_unit}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">{row.preparation_loss_percentage > 0 ? formatPercent(row.preparation_loss_percentage) : "—"}</td>
              <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                {row.required_stock_quantity !== null ? `${formatRecipeQuantity(row.required_stock_quantity)} ${row.stock_unit ?? ""}` : "—"}
              </td>
              <td className="px-3 py-2.5 text-right">
                <MoneyOrMissing value={row.unit_cost} missingLabel="Belum ada harga" />
              </td>
              <td className="px-3 py-2.5 text-right">
                <MoneyOrMissing value={row.cost_per_portion} missingLabel="—" />
              </td>
              <td className="px-3 py-2.5 pr-4 text-right font-semibold">
                <MoneyOrMissing value={row.total_cost} missingLabel="—" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

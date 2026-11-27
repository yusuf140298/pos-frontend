import { Fragment, useState } from "react"
import { ArrowDownRight, ArrowRight, ArrowUpRight, ChevronDown, TrendingUp } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { IngredientFilters } from "@/features/menu-costing/components/ingredient-filters"
import { describePeriod, readPeriod } from "@/features/menu-costing/lib/report-period"
import { ListBody, ResultSummary } from "@/features/menus/components/menu-list-ui"
import { formatPercent, formatRecipeQuantity } from "@/features/recipes/lib/recipe-labels"
import { formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuCostingService } from "@/services/menu-costing.service"
import type { IngredientCostRow } from "@/types/menu-costing"

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

/** Direction of the backend's change percentage. A higher ingredient cost is a cost increase (bad). */
function CostChange({ row }: { row: IngredientCostRow }) {
  if (row.cost_change_percentage === null) {
    return <span className="text-xs text-muted-foreground">{row.previous_average_cost === null ? "Harga pertama" : "—"}</span>
  }

  if (row.cost_change_percentage === 0) {
    return (
      <span className="inline-flex items-center gap-1 text-sm text-stone-600">
        <ArrowRight className="size-3.5" aria-hidden="true" />
        Stabil
      </span>
    )
  }

  const isUp = row.cost_change_percentage > 0
  const Icon = isUp ? ArrowUpRight : ArrowDownRight

  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-sm font-semibold tabular-nums", isUp ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700")}>
      <Icon className="size-3.5" aria-hidden="true" />
      <span className="sr-only">{isUp ? "Naik" : "Turun"}</span>
      {isUp ? "+" : ""}
      {formatPercent(row.cost_change_percentage)}
    </span>
  )
}

/**
 * Ingredient average cost evolution (GET /v1/inventory/reports/ingredient-cost-analysis):
 * average cost before the period vs at its end, and the costed purchases of the period.
 * Sorted by the server, largest increase first.
 */
export default function IngredientCostsPage() {
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const period = readPeriod(searchParams)
  const productId = Number(searchParams.get("product")) || null
  const categoryId = Number(searchParams.get("category")) || null
  const [expandedId, setExpandedId] = useState<number | null>(null)

  const report = usePaginatedResource(menuCostingService.ingredientCosts, { ...period.query, product_id: productId, category_id: categoryId, page, per_page: perPage })
  useClampPage(page, report.data?.meta.last_page, updateParams)

  const hasFilters = productId !== null || categoryId !== null
  const resetFilters = () => updateParams({ product: null, product_name: null, category: null })
  const items = report.data?.items ?? []
  const meta = report.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Inventori" title="Analisis Harga Bahan" description="Perubahan harga modal rata-rata bahan baku dibanding sebelum periode, beserta pembelian yang terjadi pada periode itu." />

      <section aria-label="Analisis harga bahan" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <IngredientFilters searchParams={searchParams} updateParams={updateParams} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ResultSummary total={meta?.total} noun="bahan" hasFilters={hasFilters} onReset={resetFilters} />
            {report.data && <p className="text-sm text-muted-foreground">Periode {describePeriod(report.data.period)}</p>}
          </div>
        </div>

        <ListBody
          status={report.status}
          error={report.error}
          isFetching={report.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="bahan"
          emptyIcon={TrendingUp}
          emptyDescription="Belum ada bahan yang punya riwayat harga modal sampai akhir periode ini."
          onRetry={report.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-250 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Bahan</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Harga sebelumnya</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Harga rata-rata kini</TableHead>
                  <TableHead className={cn(headClassName, "w-36")}>Perubahan</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Harga beli terakhir</TableHead>
                  <TableHead className={cn(headClassName, "w-36 pr-5 text-right")}>Pembelian</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => {
                  const lastPurchase = row.purchases.at(-1)
                  const isExpanded = expandedId === row.product_id
                  const changed = formatTransactionDate(row.last_changed_at)

                  return (
                    <Fragment key={row.product_id}>
                      <TableRow className="hover:bg-stone-50">
                        <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                          <p className="truncate font-medium text-foreground">{row.product_name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            <span className="font-mono">{row.product_code}</span> · per {row.unit}
                            {changed && ` · berubah ${changed.date}`}
                          </p>
                        </TableCell>
                        <TableCell className="py-3 text-right tabular-nums">{row.previous_average_cost !== null ? formatRupiah(row.previous_average_cost) : "—"}</TableCell>
                        <TableCell className="py-3 text-right font-semibold tabular-nums">{formatRupiah(row.current_average_cost)}</TableCell>
                        <TableCell className="py-3">
                          <CostChange row={row} />
                        </TableCell>
                        <TableCell className="py-3 text-right tabular-nums">
                          {lastPurchase ? formatRupiah(lastPurchase.unit_cost) : <span className="text-xs text-muted-foreground">Tidak ada di periode ini</span>}
                        </TableCell>
                        <TableCell className="py-3 pr-5 text-right">
                          {row.purchases.length > 0 ? (
                            <Button variant="ghost" size="sm" aria-expanded={isExpanded} onClick={() => setExpandedId(isExpanded ? null : row.product_id)} className="h-8 gap-1 rounded-lg px-2">
                              {row.purchases.length}×
                              <ChevronDown className={cn("size-3.5 transition-transform", isExpanded && "rotate-180")} aria-hidden="true" />
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                      {isExpanded && (
                        <TableRow className="bg-stone-50/60 hover:bg-stone-50/60">
                          <TableCell colSpan={6} className="px-5 py-3">
                            <ul className="divide-y divide-border rounded-xl border border-border bg-card text-sm">
                              {row.purchases.map((purchase) => (
                                <li key={`${purchase.transaction_number}-${purchase.unit_cost}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2">
                                  <span className="min-w-0">
                                    <span className="font-mono text-xs">{purchase.transaction_number}</span>
                                    <span className="text-muted-foreground">
                                      {" "}
                                      · {formatTransactionDate(purchase.transaction_date)?.date}
                                      {purchase.supplier_name && ` · ${purchase.supplier_name}`}
                                    </span>
                                  </span>
                                  <span className="tabular-nums">
                                    {formatRecipeQuantity(purchase.quantity)} {row.unit} × {formatRupiah(purchase.unit_cost)} = <span className="font-semibold">{formatRupiah(purchase.total_cost)}</span>
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {report.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="bahan"
            disabled={report.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>
    </div>
  )
}

import { CircleAlert, Soup } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { IngredientFilters } from "@/features/menu-costing/components/ingredient-filters"
import { describePeriod, readPeriod } from "@/features/menu-costing/lib/report-period"
import { ListBody, ResultSummary } from "@/features/menus/components/menu-list-ui"
import { formatRecipeQuantity } from "@/features/recipes/lib/recipe-labels"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuCostingService } from "@/services/menu-costing.service"

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

/**
 * Ingredient usage of a period from the stock ledger (GET /v1/inventory/reports/ingredient-
 * consumption): sales usage by recipe, other consumption, returns, net quantity and cost.
 * Sorted by the server by cost, highest first.
 */
export default function IngredientConsumptionPage() {
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const period = readPeriod(searchParams)
  const productId = Number(searchParams.get("product")) || null
  const categoryId = Number(searchParams.get("category")) || null

  const report = usePaginatedResource(menuCostingService.ingredientConsumption, { ...period.query, product_id: productId, category_id: categoryId, page, per_page: perPage })
  useClampPage(page, report.data?.meta.last_page, updateParams)

  const hasFilters = productId !== null || categoryId !== null
  const resetFilters = () => updateParams({ product: null, product_name: null, category: null })
  const items = report.data?.items ?? []
  const meta = report.data?.meta
  const hasUncosted = items.some((row) => !row.cost_complete)

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Inventori" title="Konsumsi Bahan" description="Pemakaian bahan baku dari penjualan (berdasarkan resep) dan pemakaian lain, sesuai kartu stok." />

      <section aria-label="Konsumsi bahan baku" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <IngredientFilters searchParams={searchParams} updateParams={updateParams} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ResultSummary total={meta?.total} noun="bahan" hasFilters={hasFilters} onReset={resetFilters} />
            {report.data && <p className="text-sm text-muted-foreground">Periode {describePeriod(report.data.period)}</p>}
          </div>
          {hasUncosted && (
            <p className="flex gap-2 text-xs text-amber-800">
              <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              Sebagian pergerakan belum punya nilai biaya, jadi nilai konsumsi bahan bertanda “belum lengkap” lebih kecil dari sebenarnya.
            </p>
          )}
        </div>

        <ListBody
          status={report.status}
          error={report.error}
          isFetching={report.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="bahan"
          emptyIcon={Soup}
          emptyDescription="Belum ada pemakaian bahan pada periode ini."
          onRetry={report.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-260 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Bahan</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>Untuk penjualan</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>Pemakaian lain</TableHead>
                  <TableHead className={cn(headClassName, "w-28 text-right")}>Retur</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>Total terpakai</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Nilai konsumsi</TableHead>
                  <TableHead className={cn(headClassName, "w-28 pr-5 text-right")}>Dipakai menu</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.product_id} className="hover:bg-stone-50">
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <p className="truncate font-medium text-foreground">{row.product_name}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">{row.product_code}</p>
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatRecipeQuantity(row.sales_quantity)}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatRecipeQuantity(row.consumption_quantity)}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{row.returned_quantity > 0 ? `−${formatRecipeQuantity(row.returned_quantity)}` : "—"}</TableCell>
                    <TableCell className="py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                      {formatRecipeQuantity(row.total_quantity)} <span className="font-normal text-muted-foreground">{row.unit}</span>
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">
                      {formatRupiah(row.total_cost)}
                      {!row.cost_complete && <p className="text-xs text-amber-700">belum lengkap</p>}
                    </TableCell>
                    <TableCell className="py-3 pr-5 text-right tabular-nums">{row.menus_count > 0 ? `${row.menus_count} menu` : "—"}</TableCell>
                  </TableRow>
                ))}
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

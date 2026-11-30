import { useId } from "react"
import { CircleAlert, PieChart, UtensilsCrossed, X } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PeriodFilter, SortHeader, SummaryTile } from "@/features/menu-costing/components/menu-costing-ui"
import { MenuPerformance } from "@/features/menu-costing/components/menu-performance"
import { useMenuCategoryOptions } from "@/features/menu-costing/hooks/use-menu-category-options"
import { describePeriod, readPeriod } from "@/features/menu-costing/lib/report-period"
import { ListBody, ResultSummary, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { MoneyOrMissing } from "@/features/recipes/components/recipe-ui"
import { formatPercent } from "@/features/recipes/lib/recipe-labels"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuCostingService } from "@/services/menu-costing.service"
import type { MenuProfitabilitySortBy } from "@/types/menu-costing"

const ALL_VALUE = "all"
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const numberFormatter = new Intl.NumberFormat("id-ID")
const sortKeys: MenuProfitabilitySortBy[] = ["menu_name", "quantity_sold", "gross_sales", "net_revenue", "total_cogs", "gross_profit", "food_cost_percentage", "gross_margin_percentage"]

/**
 * Menu profitability from the sales history (GET /v1/financial/reports/menu-profitability):
 * each sale keeps the price, discount and HPP recorded when it happened. Sorting and paging are
 * done by the server; menus whose sales lack a cost show "Belum lengkap" instead of a profit.
 */
export default function MenuProfitabilityPage() {
  const categoryId = useId()
  const categories = useMenuCategoryOptions()
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const period = readPeriod(searchParams)
  const menuCategoryId = Number(searchParams.get("category")) || null
  const menuId = Number(searchParams.get("menu")) || null
  const menuName = searchParams.get("menu_name")
  const sortParameter = searchParams.get("sort") as MenuProfitabilitySortBy | null
  const sortBy = sortParameter && sortKeys.includes(sortParameter) ? sortParameter : "gross_profit"
  const sortDirection = searchParams.get("dir") === "asc" ? "asc" : "desc"

  const params = { ...period.query, menu_category_id: menuCategoryId, menu_id: menuId, sort_by: sortBy, sort_direction: sortDirection, page, per_page: perPage } as const
  const report = usePaginatedResource(menuCostingService.profitability, params)
  useClampPage(page, report.data?.meta.last_page, updateParams)

  const hasFilters = menuCategoryId !== null || menuId !== null
  const resetFilters = () => updateParams({ category: null, menu: null, menu_name: null })
  const sortHeader = (key: MenuProfitabilitySortBy, label: string, align: "left" | "right" = "right") => (
    <SortHeader
      label={label}
      active={sortBy === key}
      direction={sortDirection}
      align={align}
      onClick={() => updateParams({ sort: key === "gross_profit" ? null : key, dir: sortBy === key && sortDirection === "desc" ? "asc" : key === "menu_name" ? "asc" : null })}
    />
  )

  const totals = report.data?.totals
  const items = report.data?.items ?? []
  const meta = report.data?.meta
  const periodLabel = describePeriod(report.data?.period)

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Keuangan" title="Profitabilitas Menu" description="Penjualan, HPP, dan laba kotor per menu dari transaksi yang sudah dibayar. HPP memakai catatan saat transaksi terjadi, bukan resep hari ini." />

      <div className="@container/toolbar rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
        <PeriodFilter searchParams={searchParams} updateParams={updateParams} />
      </div>

      {totals && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryTile label="Porsi terjual" value={numberFormatter.format(totals.quantity_sold)} hint={periodLabel ?? undefined} />
          <SummaryTile label="Pendapatan bersih" value={formatRupiah(totals.net_revenue)} hint={`Penjualan kotor ${formatRupiah(totals.gross_sales)}`} tone="brand" />
          <SummaryTile label="Total HPP" value={formatRupiah(totals.total_cogs)} hint={`Food cost rata-rata ${formatPercent(totals.average_food_cost_percentage)}`} />
          <SummaryTile
            label="Gross margin rata-rata"
            value={formatPercent(totals.average_gross_margin_percentage)}
            hint={totals.menus_with_incomplete_cost > 0 ? `${totals.menus_with_incomplete_cost} menu biayanya belum lengkap` : "Semua penjualan sudah ber-HPP"}
            tone={totals.menus_with_incomplete_cost > 0 ? "warning" : undefined}
          />
        </div>
      )}
      {totals && totals.menus_with_incomplete_cost > 0 && (
        <p role="status" className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {totals.menus_with_incomplete_cost} menu punya penjualan tanpa HPP (belum ada resep atau bahan tanpa harga modal). Laba dan persentasenya tidak ditampilkan agar tidak terlihat lebih besar dari
          sebenarnya. Rata-rata food cost dan margin hanya menghitung menu yang biayanya lengkap.
        </p>
      )}

      <section aria-label="Profitabilitas per menu" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="grid gap-3 @xl/toolbar:grid-cols-2">
            {menuId ? (
              <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-stone-50 pr-1 pl-3 text-sm">
                <UtensilsCrossed className="size-4 shrink-0 text-stone-400" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  Menu: <span className="font-medium text-foreground">{menuName ?? `#${menuId}`}</span>
                </span>
                <Button variant="ghost" size="icon" onClick={() => updateParams({ menu: null, menu_name: null })} aria-label="Hapus filter menu" className="size-8 rounded-lg">
                  <X className="size-3.5" aria-hidden="true" />
                </Button>
              </div>
            ) : (
              <MenuPicker label="Filter menu" placeholder="Filter nama menu…" onSelect={(menu) => updateParams({ menu: String(menu.id), menu_name: menu.name })} />
            )}
            <ToolbarSelect id={categoryId} label="Kategori menu" value={menuCategoryId ? String(menuCategoryId) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>
          <ResultSummary total={meta?.total} noun="menu terjual" hasFilters={hasFilters} onReset={resetFilters} />
        </div>

        <ListBody
          status={report.status}
          error={report.error}
          isFetching={report.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="menu"
          emptyIcon={PieChart}
          emptyDescription="Belum ada penjualan yang dibayar pada periode ini."
          onRetry={report.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-330 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>{sortHeader("menu_name", "Menu", "left")}</TableHead>
                  <TableHead className={cn(headClassName, "w-24 text-right")}>{sortHeader("quantity_sold", "Terjual")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>Harga jual</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>{sortHeader("net_revenue", "Penjualan bersih")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>{sortHeader("total_cogs", "Total HPP")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>HPP / porsi</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>{sortHeader("gross_profit", "Laba kotor")}</TableHead>
                  <TableHead className={cn(headClassName, "w-28 text-right")}>{sortHeader("food_cost_percentage", "Food cost")}</TableHead>
                  <TableHead className={cn(headClassName, "w-28 pr-5 text-right")}>{sortHeader("gross_margin_percentage", "Margin")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={row.menu_id} className="hover:bg-stone-50">
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <p className="truncate font-medium text-foreground">{row.menu_name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {row.category_name ?? "Tanpa kategori"}
                        {!row.cost_complete && <span className="text-amber-800"> · {numberFormatter.format(row.uncosted_quantity)} porsi tanpa HPP</span>}
                      </p>
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{numberFormatter.format(row.quantity_sold)}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums" title="Harga jual menu saat ini">
                      {formatRupiah(row.current_price)}
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">
                      {formatRupiah(row.net_revenue)}
                      {row.discount_amount > 0 && <p className="text-xs text-muted-foreground">diskon {formatRupiah(row.discount_amount)}</p>}
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatRupiah(row.total_cogs)}</TableCell>
                    <TableCell className="py-3 text-right">
                      <MoneyOrMissing value={row.hpp_per_unit} />
                    </TableCell>
                    <TableCell className={cn("py-3 text-right font-semibold", row.gross_profit !== null && row.gross_profit < 0 && "text-red-700")}>
                      <MoneyOrMissing value={row.gross_profit} />
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatPercent(row.food_cost_percentage)}</TableCell>
                    <TableCell className="py-3 pr-5 text-right tabular-nums">{formatPercent(row.gross_margin_percentage)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {report.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="menu"
            disabled={report.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <MenuPerformance period={period.query} />
    </div>
  )
}

import { useCallback, useId, useMemo, useState } from "react"
import { BookOpenCheck, Calculator, CircleAlert, Plus, Scale } from "lucide-react"
import { Link } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { SortHeader, SummaryTile } from "@/features/menu-costing/components/menu-costing-ui"
import { useMenuCategoryOptions } from "@/features/menu-costing/hooks/use-menu-category-options"
import { ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { CostStatusPill, MoneyOrMissing } from "@/features/recipes/components/recipe-ui"
import { costStatuses, formatPercent, translateRecipeMessage } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { menuCostingService } from "@/services/menu-costing.service"
import type { MenuCostRow, MenuCostStatus } from "@/types/menu-costing"

const ALL_VALUE = "all"
/** The backend allows up to 200 rows per page; the page sorts and filters these rows locally. */
const ROWS_PER_REQUEST = 200
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const statusSegments = [{ value: null, label: "Semua" }, ...(Object.keys(costStatuses) as MenuCostStatus[]).map((status) => ({ value: status, label: costStatuses[status].label }))]

type SortKey = "menu_name" | "selling_price" | "cost_per_portion" | "gross_profit_per_portion" | "food_cost_percentage" | "gross_margin_percentage"

/** Nulls (unknown cost) always last, whatever the direction. */
function sortRows(rows: MenuCostRow[], key: SortKey, direction: "asc" | "desc"): MenuCostRow[] {
  return [...rows].sort((a, b) => {
    const left = a[key]
    const right = b[key]

    if (left === null || right === null) {
      return (left === null ? 1 : 0) - (right === null ? 1 : 0)
    }

    const order = typeof left === "string" ? left.localeCompare(right as string, "id") : (left as number) - (right as number)

    return direction === "asc" ? order : -order
  })
}

/**
 * HPP per menu today: the recipe in effect today valued at today's average ingredient costs
 * (GET /v1/financial/reports/menu-cost). Every figure comes from the backend; menus without a
 * recipe or with an ingredient lacking cost show their status instead of a zero cost.
 */
export default function MenuCostsPage() {
  const { can } = useAuth()
  const canCreateRecipe = can("inventory_recipes.create")
  const canCalculate = can("inventory_recipes.calculate")
  const categoryId = useId()
  const categories = useMenuCategoryOptions()

  const { searchParams, search, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const menuCategoryId = Number(searchParams.get("category")) || null
  const statusParameter = searchParams.get("status")
  const status = statusParameter && statusParameter in costStatuses ? (statusParameter as MenuCostStatus) : null
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({ key: "menu_name", direction: "asc" })

  // The status filter runs on the server (cost_status), so it covers every menu, not just one page.
  const report = usePaginatedResource(menuCostingService.menuCost, { search, menu_category_id: menuCategoryId, cost_status: status, page: 1, per_page: ROWS_PER_REQUEST })
  const allRows = useMemo(() => report.data?.items ?? [], [report.data])
  const rows = useMemo(() => sortRows(allRows, sort.key, sort.direction), [allRows, sort])

  // Count per status: meta.total of a one-row request per status (the costs of one menu only).
  const countKey = JSON.stringify({ search, menu_category_id: menuCategoryId })
  const loadCounts = useCallback(async (signal: AbortSignal) => {
    const base = JSON.parse(countKey) as { search: string; menu_category_id: number | null }
    const statuses: MenuCostStatus[] = ["COSTED", "INCOMPLETE_COST", "MISSING_RECIPE"]
    const totals = await Promise.all(statuses.map((value) => menuCostingService.menuCost({ ...base, cost_status: value, page: 1, per_page: 1 }, signal)))

    return Object.fromEntries(statuses.map((value, index) => [value, totals[index].meta.total])) as Record<MenuCostStatus, number>
  }, [countKey])
  const counts = useApiResource(loadCounts)
  const count = (value: MenuCostStatus) => counts.data?.[value] ?? 0

  const hasFilters = search !== "" || menuCategoryId !== null || status !== null
  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, category: null, status: null })
  }

  const toggleSort = (key: SortKey) => setSort((current) => ({ key, direction: current.key === key && current.direction === "desc" ? "asc" : current.key === key ? "desc" : key === "menu_name" ? "asc" : "desc" }))
  const sortHeader = (key: SortKey, label: string, align: "left" | "right" = "right") => <SortHeader label={label} active={sort.key === key} direction={sort.direction} align={align} onClick={() => toggleSort(key)} />
  const total = report.data?.meta.total

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resep & HPP"
        title="HPP Menu"
        description="Harga pokok per porsi dari resep yang berlaku hari ini dan harga modal rata-rata bahan saat ini, dibandingkan dengan harga jual."
        actions={
          canCalculate && (
            <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
              <Link to="/recipes/simulator">
                <Calculator className="size-4" aria-hidden="true" />
                Simulasi HPP
              </Link>
            </Button>
          )
        }
      />

      {counts.data && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <SummaryTile label="Menu aktif" value={count("COSTED") + count("INCOMPLETE_COST") + count("MISSING_RECIPE")} hint={report.data?.asOf ? `Per ${formatCalendarDate(report.data.asOf)}` : undefined} />
          <SummaryTile label="Biaya lengkap" value={count("COSTED")} tone="brand" />
          <SummaryTile label="Biaya belum lengkap" value={count("INCOMPLETE_COST")} hint="Ada bahan tanpa harga modal / konversi" tone={count("INCOMPLETE_COST") > 0 ? "warning" : undefined} />
          <SummaryTile label="Belum ada resep" value={count("MISSING_RECIPE")} hint="HPP penjualannya tidak tercatat" tone={count("MISSING_RECIPE") > 0 ? "negative" : undefined} />
        </div>
      )}

      <section aria-label="HPP per menu" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nama menu…" label="Cari menu" />
            <SegmentFilter label="Filter status biaya" options={statusSegments} value={status} onChange={(value) => updateParams({ status: value })} />
          </div>
          <div className="grid gap-3 @xl/toolbar:grid-cols-2">
            <ToolbarSelect id={categoryId} label="Kategori menu" value={menuCategoryId ? String(menuCategoryId) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>
          <ResultSummary total={total} noun="menu" hasFilters={hasFilters} onReset={resetFilters} />
          {total !== undefined && total > ROWS_PER_REQUEST && (
            <p className="flex gap-2 text-xs text-amber-800">
              <CircleAlert className="size-3.5 shrink-0" aria-hidden="true" />
              Menampilkan {ROWS_PER_REQUEST} menu pertama (urut nama). Pengurutan kolom hanya berlaku untuk menu yang tampil; persempit dengan pencarian, kategori, atau status.
            </p>
          )}
        </div>

        <ListBody
          status={report.status}
          error={report.error}
          isFetching={report.isFetching}
          isEmpty={rows.length === 0}
          hasFilters={hasFilters}
          noun="menu"
          emptyIcon={Scale}
          emptyDescription="Belum ada menu aktif."
          onRetry={report.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-275 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>{sortHeader("menu_name", "Menu", "left")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>{sortHeader("selling_price", "Harga jual")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>{sortHeader("cost_per_portion", "HPP / porsi")}</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>{sortHeader("gross_profit_per_portion", "Laba kotor")}</TableHead>
                  <TableHead className={cn(headClassName, "w-28 text-right")}>{sortHeader("food_cost_percentage", "Food cost")}</TableHead>
                  <TableHead className={cn(headClassName, "w-32 text-right")}>{sortHeader("gross_margin_percentage", "Margin")}</TableHead>
                  <TableHead className={cn(headClassName, "w-44")}>Status</TableHead>
                  <TableHead className={cn(headClassName, "w-36 pr-5")}>Resep</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.menu_id} className="align-top hover:bg-stone-50">
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <p className="truncate font-medium text-foreground">{row.menu_name}</p>
                      <p className="truncate text-xs text-muted-foreground">{row.category_name ?? "Tanpa kategori"}</p>
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatRupiah(row.selling_price)}</TableCell>
                    <TableCell className="py-3 text-right font-semibold">
                      <MoneyOrMissing value={row.cost_per_portion} missingLabel={row.cost_status === "MISSING_RECIPE" ? "—" : "Belum lengkap"} />
                      {row.cost_per_portion === null && row.known_cost_per_portion !== undefined && row.known_cost_per_portion > 0 && (
                        <p className="text-xs font-normal text-muted-foreground">min. {formatRupiah(row.known_cost_per_portion)}</p>
                      )}
                    </TableCell>
                    <TableCell className={cn("py-3 text-right", row.gross_profit_per_portion !== null && row.gross_profit_per_portion < 0 && "text-red-700")}>
                      <MoneyOrMissing value={row.gross_profit_per_portion} missingLabel="—" />
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatPercent(row.food_cost_percentage)}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{formatPercent(row.gross_margin_percentage)}</TableCell>
                    <TableCell className="max-w-0 py-3 whitespace-normal">
                      <CostStatusPill status={row.cost_status} />
                      {row.cost_status !== "COSTED" && row.warnings.length > 0 && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{row.warnings.map(translateRecipeMessage).join(" ")}</p>}
                    </TableCell>
                    <TableCell className="py-3 pr-5">
                      {row.recipe ? (
                        <Link to={`/recipes/${row.recipe.id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-dark hover:underline">
                          <BookOpenCheck className="size-3.5" aria-hidden="true" />v{row.recipe.version}
                        </Link>
                      ) : canCreateRecipe ? (
                        <Button asChild variant="outline" size="sm" className="h-8 gap-1 rounded-lg px-2.5">
                          <Link to="/recipes/create" state={{ menu: { id: row.menu_id, code: "", name: row.menu_name, price: row.selling_price } }}>
                            <Plus className="size-3.5" aria-hidden="true" />
                            Buat resep
                          </Link>
                        </Button>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                      {row.last_cost_update && <p className="mt-1 text-[11px] text-muted-foreground">Biaya per {formatCalendarDate(row.last_cost_update)}</p>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </ListBody>
      </section>

      <p className="text-xs text-muted-foreground">
        Food cost = HPP ÷ harga jual × 100%. Gross margin = (harga jual − HPP) ÷ harga jual × 100%. Semua angka dihitung server; HPP penjualan yang sudah terjadi tidak berubah walau resep atau harga bahan berubah.
      </p>
    </div>
  )
}

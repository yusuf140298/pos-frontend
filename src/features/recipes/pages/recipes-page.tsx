import { useId, useState } from "react"
import { BookOpenCheck, Calculator, Eye, Pencil, Plus, Trash2, UtensilsCrossed, X } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { CodePill, IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { DeleteRecipeDialog } from "@/features/recipes/components/recipe-dialogs"
import { RecipeStatusPill } from "@/features/recipes/components/recipe-ui"
import { formatRecipeQuantity, recipeStatuses } from "@/features/recipes/lib/recipe-labels"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { recipeService } from "@/services/recipe.service"
import type { Recipe, RecipeSortBy, RecipeStatus } from "@/types/recipe"

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const statusSegments = [{ value: null, label: "Semua" }, ...(Object.keys(recipeStatuses) as RecipeStatus[]).map((status) => ({ value: status, label: recipeStatuses[status].label }))]

const sortOptions: Array<{ value: string; label: string; sortBy: RecipeSortBy; direction: "asc" | "desc" }> = [
  { value: "newest", label: "Terbaru dibuat", sortBy: "created_at", direction: "desc" },
  { value: "name", label: "Nama resep (A–Z)", sortBy: "name", direction: "asc" },
  { value: "code", label: "Kode resep", sortBy: "recipe_code", direction: "asc" },
  { value: "version", label: "Versi tertinggi", sortBy: "version", direction: "desc" },
  { value: "effective", label: "Tanggal berlaku terbaru", sortBy: "effective_date", direction: "desc" },
]

/** Recipe versions of every menu: filters in the URL, actions by permission. */
export default function RecipesPage() {
  const { can } = useAuth()
  const canCreate = can("inventory_recipes.create")
  const canUpdate = can("inventory_recipes.update")
  const canDelete = can("inventory_recipes.delete")
  const canCalculate = can("inventory_recipes.calculate")
  const location = useLocation()
  const sortId = useId()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("status")
  const status = statusParameter && statusParameter in recipeStatuses ? (statusParameter as RecipeStatus) : null
  const menuId = Number(searchParams.get("menu")) || null
  const menuName = searchParams.get("menu_name")
  const sort = sortOptions.find((option) => option.value === searchParams.get("sort")) ?? sortOptions[0]

  const params = { search, menu_id: menuId, status, sort_by: sort.sortBy, sort_direction: sort.direction, page, per_page: perPage }
  const list = usePaginatedResource(recipeService.list, params)
  const [highlightedId] = useRowHighlight((location.state as { highlightId?: number } | null)?.highlightId ?? null)
  const [toDelete, setToDelete] = useState<Recipe | null>(null)
  const [deleteSession, setDeleteSession] = useState(0)

  useClampPage(page, list.data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || status !== null || menuId !== null
  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null, menu: null, menu_name: null })
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/recipes/create">
        <Plus className="size-4" aria-hidden="true" />
        Tambah resep
      </Link>
    </Button>
  )

  const actions = (
    <div className="flex flex-wrap gap-2">
      {canCalculate && (
        <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
          <Link to="/recipes/simulator">
            <Calculator className="size-4" aria-hidden="true" />
            Simulasi HPP
          </Link>
        </Button>
      )}
      {createButton}
    </div>
  )

  const items = list.data?.items ?? []
  const meta = list.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Resep & HPP" title="Resep Menu" description="Bahan baku (bill of materials) setiap menu. Resep aktif dipakai untuk menghitung HPP setiap penjualan." actions={actions} />

      <section aria-label="Daftar resep" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari kode, nama resep, atau menu…" label="Cari resep" />
            <SegmentFilter label="Filter status" options={statusSegments} value={status} onChange={(value) => updateParams({ status: value })} />
          </div>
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
              <MenuPicker label="Filter menu" placeholder="Filter menu…" onSelect={(menu) => updateParams({ menu: String(menu.id), menu_name: menu.name })} />
            )}
            <ToolbarSelect id={sortId} label="Urutkan" value={sort.value} onChange={(value) => updateParams({ sort: value === sortOptions[0].value ? null : value })}>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>
          <ResultSummary total={meta?.total} noun="resep" hasFilters={hasFilters} onReset={resetFilters} />
        </div>

        <ListBody
          status={list.status}
          error={list.error}
          isFetching={list.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="resep"
          emptyIcon={BookOpenCheck}
          emptyDescription={canCreate ? "Buat resep pertama agar HPP menu bisa dihitung dari bahan bakunya." : "Belum ada resep yang dibuat."}
          emptyAction={createButton || undefined}
          onRetry={list.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-250 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Resep</TableHead>
                  <TableHead className={headClassName}>Menu</TableHead>
                  <TableHead className={cn(headClassName, "w-20 text-center")}>Versi</TableHead>
                  <TableHead className={cn(headClassName, "w-28 text-right")}>Hasil</TableHead>
                  <TableHead className={cn(headClassName, "w-20 text-right")}>Bahan</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  <TableHead className={cn(headClassName, "w-44")}>Berlaku</TableHead>
                  <TableHead className={cn(headClassName, "w-32 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((recipe) => (
                  <TableRow key={recipe.id} className={cn("hover:bg-stone-50", recipe.id === highlightedId && "animate-row-highlight")}>
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <Link to={`/recipes/${recipe.id}`} className="block truncate font-medium text-foreground hover:text-brand-dark hover:underline">
                        {recipe.name}
                      </Link>
                      <CodePill value={recipe.recipe_code} />
                    </TableCell>
                    <TableCell className="max-w-0 py-3 whitespace-normal">
                      <p className="truncate">{recipe.menu?.name ?? "—"}</p>
                      {recipe.menu && <p className="truncate font-mono text-xs text-muted-foreground">{recipe.menu.code}</p>}
                    </TableCell>
                    <TableCell className="py-3 text-center font-semibold tabular-nums">v{recipe.version}</TableCell>
                    <TableCell className="py-3 text-right whitespace-nowrap tabular-nums">
                      {formatRecipeQuantity(recipe.yield_quantity)} {recipe.yield_unit?.name ?? "porsi"}
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{recipe.items_count ?? "—"}</TableCell>
                    <TableCell className="py-3">
                      <RecipeStatusPill status={recipe.status} />
                    </TableCell>
                    <TableCell className="py-3 text-xs whitespace-nowrap text-muted-foreground">
                      {recipe.effective_date ? (
                        <>
                          {formatCalendarDate(recipe.effective_date)}
                          {" – "}
                          {recipe.expired_date ? formatCalendarDate(recipe.expired_date) : "seterusnya"}
                        </>
                      ) : (
                        "Belum diaktifkan"
                      )}
                    </TableCell>
                    <TableCell className="py-3 pr-5">
                      <div className="flex items-center justify-end gap-1">
                        <IconAction
                          icon={Eye}
                          label={`Detail ${recipe.name}`}
                          tooltip="Detail & HPP"
                          asChild={
                            <Link to={`/recipes/${recipe.id}`} aria-label={`Detail ${recipe.name}`}>
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                          }
                        />
                        {canUpdate && recipe.status !== "ARCHIVED" && (
                          <IconAction
                            icon={Pencil}
                            label={`Edit ${recipe.name}`}
                            tooltip="Edit"
                            asChild={
                              <Link to={`/recipes/${recipe.id}/edit`} aria-label={`Edit ${recipe.name}`}>
                                <Pencil className="size-4" aria-hidden="true" />
                              </Link>
                            }
                          />
                        )}
                        {canDelete && recipe.status !== "ARCHIVED" && (
                          <IconAction
                            icon={Trash2}
                            label={`Hapus ${recipe.name}`}
                            tooltip="Hapus"
                            tone="danger"
                            onClick={() => {
                              setDeleteSession((session) => session + 1)
                              setToDelete(recipe)
                            }}
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {list.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="resep"
            disabled={list.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      {toDelete && (
        <DeleteRecipeDialog
          key={deleteSession}
          recipe={toDelete}
          onClose={() => setToDelete(null)}
          onDone={() => {
            setToDelete(null)
            list.reload()
          }}
        />
      )}
    </div>
  )
}

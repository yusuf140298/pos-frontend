import { useId, useState, type ReactNode } from "react"
import { Armchair, CircleAlert, Plus, RefreshCw, Search, SearchX, X } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteDiningTableDialog } from "@/features/tables/components/delete-dining-table-dialog"
import { DiningTableFormDialog } from "@/features/tables/components/dining-table-form-dialog"
import { DiningTablesTable } from "@/features/tables/components/dining-tables-table"
import { useTableAreaOptions } from "@/features/tables/hooks/use-table-area-options"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { tableService } from "@/services/table.service"
import type { DiningTable, DiningTableListParams, DiningTableSortBy } from "@/types/table"

const ALL_VALUE = "all"
const numberFormatter = new Intl.NumberFormat("id-ID")

const statusFilters = [
  { value: null, label: "Semua" },
  { value: "1", label: "Aktif" },
  { value: "0", label: "Nonaktif" },
] as const

const sortOptions = {
  number_asc: { label: "Nomor meja A–Z", sort_by: "table_number", sort_direction: "asc" },
  number_desc: { label: "Nomor meja Z–A", sort_by: "table_number", sort_direction: "desc" },
  capacity_desc: { label: "Kapasitas terbesar", sort_by: "capacity", sort_direction: "desc" },
  capacity_asc: { label: "Kapasitas terkecil", sort_by: "capacity", sort_direction: "asc" },
  newest: { label: "Terbaru ditambahkan", sort_by: "created_at", sort_direction: "desc" },
  oldest: { label: "Terlama ditambahkan", sort_by: "created_at", sort_direction: "asc" },
} as const satisfies Record<string, { label: string; sort_by: DiningTableSortBy; sort_direction: "asc" | "desc" }>

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "number_asc"

const capacityFilters = {
  small: { label: "1–2 orang", min: null, max: 2 },
  medium: { label: "3–4 orang", min: 3, max: 4 },
  large: { label: "5–8 orang", min: 5, max: 8 },
  xlarge: { label: "Lebih dari 8 orang", min: 9, max: null },
} as const satisfies Record<string, { label: string; min: number | null; max: number | null }>

type CapacityKey = keyof typeof capacityFilters

function readSort(value: string | null): SortKey {
  return value !== null && value in sortOptions ? (value as SortKey) : DEFAULT_SORT
}

function readCapacity(value: string | null): CapacityKey | null {
  return value !== null && value in capacityFilters ? (value as CapacityKey) : null
}

/**
 * Dialogs keep their table while closing so the exit animation still shows its content.
 * `session` changes on every opening and is used as the dialog's key.
 */
interface DialogState {
  open: boolean
  table: DiningTable | null
  session: number
}

/**
 * Dining tables (master data): search, area / status / capacity filters, sort order,
 * pagination, and create / edit / delete dialogs. Filters live in the URL.
 */
export default function DiningTablesPage() {
  const { can } = useAuth()
  const canCreate = can("tables.create")
  const canUpdate = can("tables.update")
  const canDelete = can("tables.delete")
  const ids = { area: useId(), capacity: useId(), sort: useId() }
  const areas = useTableAreaOptions()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("active")
  const areaId = Number(searchParams.get("area")) || null
  const capacity = readCapacity(searchParams.get("capacity"))
  const sort = readSort(searchParams.get("sort"))

  const params: DiningTableListParams = {
    search,
    table_area_id: areaId,
    is_active: statusParameter === "1" ? true : statusParameter === "0" ? false : null,
    min_capacity: capacity ? capacityFilters[capacity].min : null,
    max_capacity: capacity ? capacityFilters[capacity].max : null,
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(tableService.list, params)

  const [formDialog, setFormDialog] = useState<DialogState>({ open: false, table: null, session: 0 })
  const [deleteDialog, setDeleteDialog] = useState<DialogState>({ open: false, table: null, session: 0 })
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || params.is_active !== null || areaId !== null || capacity !== null
  const activeAreaCount = areas.items.filter((area) => area.is_active).length
  const hasNoAreas = areas.status === "success" && activeAreaCount === 0

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, active: null, area: null, capacity: null })
  }

  const openCreate = () => setFormDialog((current) => ({ open: true, table: null, session: current.session + 1 }))

  const createButton = canCreate && (
    <Button onClick={openCreate} disabled={hasNoAreas} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand disabled:shadow-none">
      <Plus className="size-4" aria-hidden="true" />
      Tambah meja
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Manajemen Meja"
        description="Daftar meja di setiap area beserta kapasitasnya. Nonaktifkan meja yang sedang tidak dipakai."
        actions={createButton}
      />

      {canCreate && hasNoAreas && (
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          Belum ada area meja yang aktif, jadi meja belum bisa ditambahkan.
          <Link to="/table-areas" className="font-semibold underline underline-offset-2">
            Buka Area Meja
          </Link>
        </p>
      )}

      <section aria-label="Daftar meja" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-md">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => changeSearch(event.target.value)}
                onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
                placeholder="Cari nomor atau nama meja…"
                aria-label="Cari meja berdasarkan nomor atau nama"
                maxLength={100}
                className="h-10 rounded-xl pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchInput !== "" && (
                <button
                  type="button"
                  onClick={() => changeSearch("")}
                  aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring animate-in fade-in-0 zoom-in-90 duration-150"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </form>

            <div
              role="group"
              aria-label="Filter status"
              className="grid w-full shrink-0 grid-cols-3 rounded-xl bg-stone-100 p-1 @3xl/toolbar:inline-grid @3xl/toolbar:w-auto @3xl/toolbar:auto-cols-max @3xl/toolbar:grid-flow-col @3xl/toolbar:grid-cols-none"
            >
              {statusFilters.map(({ value, label }) => {
                const isSelected = (statusParameter === "1" || statusParameter === "0" ? statusParameter : null) === value

                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateParams({ active: value })}
                    className={cn(
                      "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl/toolbar:px-3.5",
                      isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid gap-3 @xl/toolbar:grid-cols-3">
            <ToolbarSelect id={ids.area} label="Area" value={areaId ? String(areaId) : ALL_VALUE} onChange={(value) => updateParams({ area: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua area</SelectItem>
              {areas.items.map((area) => (
                <SelectItem key={area.id} value={String(area.id)}>
                  {area.name}
                  {!area.is_active && <span className="text-xs text-amber-700"> · nonaktif</span>}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <ToolbarSelect id={ids.capacity} label="Kapasitas" value={capacity ?? ALL_VALUE} onChange={(value) => updateParams({ capacity: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kapasitas</SelectItem>
              {Object.entries(capacityFilters).map(([key, option]) => (
                <SelectItem key={key} value={key}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <ToolbarSelect id={ids.sort} label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
              {Object.entries(sortOptions).map(([key, option]) => (
                <SelectItem key={key} value={key}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>

          <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-start">
            {meta && (
              <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span> {hasFilters ? "meja ditemukan" : "meja terdaftar"}
              </p>
            )}
            {hasFilters && (
              <Button variant="ghost" onClick={resetFilters} className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150 hover:text-foreground">
                <X className="size-3.5" aria-hidden="true" />
                Hapus filter
              </Button>
            )}
          </div>
        </div>

        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && <TableSkeleton />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">{error?.status === 403 ? "Anda tidak memiliki akses ke data meja" : "Data meja tidak dapat dimuat"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{error?.message}</p>
              </div>
              {error?.status !== 403 && (
                <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={reload}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Coba lagi
                </Button>
              )}
            </div>
          )}

          {status === "success" &&
            items.length === 0 &&
            (hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Tidak ada meja yang cocok"
                description="Coba kata kunci lain atau hapus filter yang sedang aktif."
                action={
                  <Button variant="outline" className="h-10 rounded-xl px-4" onClick={resetFilters}>
                    Hapus filter
                  </Button>
                }
                className="py-16"
              />
            ) : (
              <EmptyState
                icon={Armchair}
                title="Belum ada meja"
                description={canCreate ? "Tambahkan meja pertama, misalnya T01 di area Indoor untuk 4 orang." : "Belum ada meja yang terdaftar."}
                action={(!hasNoAreas && createButton) || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && meta && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <DiningTablesTable
                items={items}
                firstRowNumber={(meta.current_page - 1) * meta.per_page + 1}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onEdit={(table) => setFormDialog((current) => ({ open: true, table, session: current.session + 1 }))}
                onDelete={(table) => setDeleteDialog((current) => ({ open: true, table, session: current.session + 1 }))}
                highlightedId={highlightedId}
              />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="meja"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <DiningTableFormDialog
        key={`form-${formDialog.session}`}
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        table={formDialog.table}
        areas={areas}
        defaultAreaId={areaId !== null && areas.items.some((area) => area.id === areaId && area.is_active) ? areaId : null}
        onSaved={(saved) => {
          setFormDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()
        }}
        onMissing={reload}
      />

      <DeleteDiningTableDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        table={deleteDialog.table}
        canDeactivate={canUpdate}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onDeactivated={(updated) => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          setHighlightedId(updated.id)
          reload()
        }}
        onMissing={reload}
      />
    </div>
  )
}

function ToolbarSelect({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm text-muted-foreground @xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-9 min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div aria-label="Memuat data meja" className="divide-y divide-border">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="size-11 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-64 max-w-full rounded" />
          </div>
          <Skeleton className="hidden h-4 w-24 rounded md:block" />
          <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
        </div>
      ))}
    </div>
  )
}

import { useId, useState } from "react"
import { CircleAlert, Plus, RefreshCw, Search, SearchX, X } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteProductReferenceDialog } from "@/features/product-references/components/delete-product-reference-dialog"
import { ProductReferenceFormDialog } from "@/features/product-references/components/product-reference-form-dialog"
import { ProductReferenceTable } from "@/features/product-references/components/product-reference-table"
import { usageOf, type ProductReferenceConfig, type ProductReferencePayload, type ProductReferenceRecord } from "@/features/product-references/config"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import type { ProductReferenceListParams } from "@/types/product"

const numberFormatter = new Intl.NumberFormat("id-ID")

const statusFilters = [
  { value: null, label: "Semua" },
  { value: "1", label: "Aktif" },
  { value: "0", label: "Nonaktif" },
] as const

type SortOption = "newest" | "oldest" | "name_asc" | "name_desc" | "code_asc"

function readSort(value: string | null): SortOption {
  return value === "oldest" || value === "name_asc" || value === "name_desc" || value === "code_asc" ? value : "newest"
}

function toSortParams(sort: SortOption, codeSortKey: string): Pick<ProductReferenceListParams, "sort_by" | "sort_direction"> {
  switch (sort) {
    case "oldest":
      return { sort_by: "created_at", sort_direction: "asc" }
    case "name_asc":
      return { sort_by: "name", sort_direction: "asc" }
    case "name_desc":
      return { sort_by: "name", sort_direction: "desc" }
    case "code_asc":
      return { sort_by: codeSortKey, sort_direction: "asc" }
    default:
      return { sort_by: "created_at", sort_direction: "desc" }
  }
}

/**
 * Dialogs keep their record while closing so the exit animation still shows its content.
 * `session` changes on every opening and is used as the dialog's key, so each opening starts fresh.
 */
interface DialogState<TRecord> {
  open: boolean
  record: TRecord | null
  session: number
}

/**
 * List page for reference data (categories, units, table areas): search, status filter, sort
 * order, pagination, and create / edit / delete dialogs. Filters live in the URL.
 */
export function ProductReferencePage<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload>({
  config,
}: {
  config: ProductReferenceConfig<TRecord, TPayload>
}) {
  const { label, icon: Icon, service, permissions, codeField } = config
  const { can } = useAuth()
  const canCreate = can(permissions.create)
  const canUpdate = can(permissions.update)
  const canDelete = can(permissions.delete)
  const sortId = useId()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("active")
  const sort = readSort(searchParams.get("sort"))
  const { typeField } = config
  const typeParameter = searchParams.get("type")
  const typeFilter = typeField && typeField.options.some((option) => option.value === typeParameter) ? typeParameter : null

  const params: ProductReferenceListParams = {
    search,
    ...(typeField && typeFilter && { [typeField.key]: typeFilter }),
    is_active: statusParameter === "1" ? true : statusParameter === "0" ? false : null,
    ...toSortParams(sort, codeField.sortKey),
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(service.list, params)

  const [formDialog, setFormDialog] = useState<DialogState<TRecord>>({ open: false, record: null, session: 0 })
  const [deleteDialog, setDeleteDialog] = useState<DialogState<TRecord>>({ open: false, record: null, session: 0 })
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = params.search !== "" || params.is_active !== null || typeFilter !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, active: null, type: null })
  }

  const openCreate = () => setFormDialog((current) => ({ open: true, record: null, session: current.session + 1 }))

  const createButton = canCreate && (
    <Button onClick={openCreate} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah {label}
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={config.eyebrow ?? "Master Inventory"} title={config.page.title} description={config.page.description} actions={createButton} />

      <section aria-label={`Daftar ${label}`} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {/* Container queries: the space depends on the sidebar, not just the viewport. */}
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-md">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => changeSearch(event.target.value)}
                onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
                placeholder={`Cari nama atau ${codeField.label.toLowerCase()}…`}
                aria-label={`Cari ${label} berdasarkan nama atau ${codeField.label.toLowerCase()}`}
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
              {statusFilters.map(({ value, label: filterLabel }) => {
                const isSelected = (statusParameter === "1" || statusParameter === "0" ? statusParameter : null) === value

                return (
                  <button
                    key={filterLabel}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateParams({ active: value })}
                    className={cn(
                      "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl/toolbar:px-3.5",
                      isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                    )}
                  >
                    {filterLabel}
                  </button>
                )
              })}
            </div>
          </div>

          {typeField && (
            <div role="group" aria-label={`Filter ${typeField.label.toLowerCase()}`} className="grid w-full grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 @xl/toolbar:inline-grid @xl/toolbar:w-auto @xl/toolbar:auto-cols-max @xl/toolbar:grid-flow-col @xl/toolbar:grid-cols-none">
              {[{ value: null, label: "Semua jenis" }, ...typeField.options].map((option) => {
                const isSelected = typeFilter === option.value

                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateParams({ type: option.value })}
                    className={cn(
                      "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                    )}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          )}

          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between">
            <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-start">
              {meta && (
                <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span>{" "}
                  {hasFilters ? `${label} ditemukan` : `${label} terdaftar`}
                </p>
              )}
              {hasFilters && (
                <Button variant="ghost" onClick={resetFilters} className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150 hover:text-foreground">
                  <X className="size-3.5" aria-hidden="true" />
                  Hapus filter
                </Button>
              )}
            </div>

            <div className="flex min-w-0 items-center gap-2.5">
              <label htmlFor={sortId} className="shrink-0 text-sm text-muted-foreground">
                Urutkan
              </label>
              <Select value={sort} onValueChange={(value) => updateParams({ sort: value === "newest" ? null : value })}>
                <SelectTrigger id={sortId} className="h-9 min-w-0 flex-1 @xl/toolbar:w-52 @xl/toolbar:flex-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="newest">Terbaru ditambahkan</SelectItem>
                  <SelectItem value="oldest">Terlama ditambahkan</SelectItem>
                  <SelectItem value="name_asc">Nama A–Z</SelectItem>
                  <SelectItem value="name_desc">Nama Z–A</SelectItem>
                  <SelectItem value="code_asc">{codeField.label} A–Z</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && <TableSkeleton label={label} />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  {error?.status === 403 ? `Anda tidak memiliki akses ke data ${label}` : `Data ${label} tidak dapat dimuat`}
                </p>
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
                title={`Tidak ada ${label} yang cocok`}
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
                icon={Icon}
                title={`Belum ada ${label}`}
                description={canCreate ? `Tambahkan ${label} pertama, misalnya ${config.emptyExamples}.` : `Belum ada ${label} yang terdaftar.`}
                action={createButton || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && meta && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <ProductReferenceTable
                items={items}
                label={label}
                codeLabel={codeField.label}
                getCode={codeField.getValue}
                usageColumn={usageOf(config).column}
                typeColumn={typeField ? { label: typeField.label, render: typeField.renderBadge } : undefined}
                firstRowNumber={(meta.current_page - 1) * meta.per_page + 1}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onEdit={(record) => setFormDialog((current) => ({ open: true, record, session: current.session + 1 }))}
                onDelete={(record) => setDeleteDialog((current) => ({ open: true, record, session: current.session + 1 }))}
                highlightedId={highlightedId}
              />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel={label}
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <ProductReferenceFormDialog
        key={`form-${formDialog.session}`}
        config={config}
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        record={formDialog.record}
        onSaved={(saved) => {
          setFormDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()
        }}
        onMissing={reload}
      />

      <DeleteProductReferenceDialog
        key={`delete-${deleteDialog.session}`}
        config={config}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        record={deleteDialog.record}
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

function TableSkeleton({ label }: { label: string }) {
  return (
    <div aria-label={`Memuat data ${label}`} className="divide-y divide-border">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="hidden h-4 w-6 rounded md:block" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-64 max-w-full rounded" />
          </div>
          <Skeleton className="h-5 w-16 rounded-md" />
          <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
          <Skeleton className="hidden size-9 rounded-lg md:block" />
        </div>
      ))}
    </div>
  )
}

import { useState } from "react"
import { CircleAlert, Plus, RefreshCw, Search, SearchX, X } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteSimpleMasterDataDialog } from "@/features/simple-master-data/components/delete-simple-master-data-dialog"
import { SimpleMasterDataFormDialog } from "@/features/simple-master-data/components/simple-master-data-form-dialog"
import { SimpleMasterDataTable } from "@/features/simple-master-data/components/simple-master-data-table"
import type { SimpleMasterDataConfig } from "@/features/simple-master-data/config"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import type { ActiveStatus, SimpleMasterDataListParams, SimpleMasterDataRecord } from "@/types/simple-master-data"

const statusFilters: Array<{ value: ActiveStatus | null; label: string }> = [
  { value: null, label: "Semua" },
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
]

function readStatus(value: string | null): ActiveStatus | null {
  return value === "active" || value === "inactive" ? value : null
}

/**
 * Dialogs keep their target while closing so the exit animation still shows its content.
 * `session` changes on every opening and is used as the dialog's key, so each opening starts fresh.
 */
interface DialogState {
  open: boolean
  record: SimpleMasterDataRecord | null
  session: number
}

const closedDialog: DialogState = { open: false, record: null, session: 0 }

/**
 * List page for simple master data (positions, job titles): search, status filter,
 * pagination, and create / edit / delete dialogs. The filters live in the URL
 * (?q=&status=&page=&per_page=) so a filtered view can be shared and survives a refresh.
 */
export function SimpleMasterDataPage({ config }: { config: SimpleMasterDataConfig }) {
  const { label, icon: Icon, service, permissions, page } = config
  const { can } = useAuth()
  const canCreate = can(permissions.create)
  const canUpdate = can(permissions.update)
  const canDelete = can(permissions.delete)

  const { searchParams, search, page: currentPage, perPage, updateParams, searchInput, changeSearch, clearSearchInput } =
    useListUrlState()
  const params: SimpleMasterDataListParams = {
    search,
    status: readStatus(searchParams.get("status")),
    page: currentPage,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(service.list, params)

  const [formDialog, setFormDialog] = useState<DialogState>(closedDialog)
  const [deleteDialog, setDeleteDialog] = useState<DialogState>(closedDialog)
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(currentPage, data?.meta.last_page, updateParams)

  const hasFilters = params.search !== "" || params.status !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null })
  }

  const openCreate = () => setFormDialog((current) => ({ open: true, record: null, session: current.session + 1 }))
  const openEdit = (record: SimpleMasterDataRecord) => setFormDialog((current) => ({ open: true, record, session: current.session + 1 }))
  const openDelete = (record: SimpleMasterDataRecord) => setDeleteDialog((current) => ({ open: true, record, session: current.session + 1 }))

  const handleSaved = (saved: SimpleMasterDataRecord) => {
    setFormDialog((current) => ({ ...current, open: false }))
    setHighlightedId(saved.id)
    reload()
  }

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
      <PageHeader
        eyebrow={page.section}
        title={page.title}
        description={page.description}
        actions={createButton}
      />

      <section aria-label={`Daftar ${label}`} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => changeSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
              placeholder={`Cari nama ${label}…`}
              aria-label={`Cari nama ${label}`}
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

          <div role="group" aria-label="Filter status" className="inline-flex shrink-0 self-start rounded-xl bg-stone-100 p-1 sm:self-auto">
            {statusFilters.map(({ value, label }) => {
              const isSelected = params.status === value

              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateParams({ status: value })}
                  className={cn(
                    "h-8 rounded-lg px-3.5 text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Body */}
        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand"
            />
          )}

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

          {status === "success" && items.length === 0 && (
            hasFilters ? (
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
                description={
                  canCreate
                    ? `Tambahkan ${label} pertama, misalnya ${config.emptyExamples}.`
                    : `Belum ada ${label} yang terdaftar.`
                }
                action={createButton || undefined}
                className="py-16"
              />
            )
          )}

          {status === "success" && items.length > 0 && meta && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <SimpleMasterDataTable
                items={items}
                label={label}
                firstRowNumber={(meta.current_page - 1) * meta.per_page + 1}
                canUpdate={canUpdate}
                canDelete={canDelete}
                onEdit={openEdit}
                onDelete={openDelete}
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
            onPageChange={(page) => updateParams({ page: page > 1 ? String(page) : null })}
            onPerPageChange={(perPage) => updateParams({ per_page: perPage === DEFAULT_PER_PAGE ? null : String(perPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <SimpleMasterDataFormDialog
        key={`form-${formDialog.session}`}
        config={config}
        open={formDialog.open}
        record={formDialog.record}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        onSaved={handleSaved}
        onMissing={reload}
      />

      <DeleteSimpleMasterDataDialog
        key={`delete-${deleteDialog.session}`}
        config={config}
        open={deleteDialog.open}
        record={deleteDialog.record}
        canDeactivate={canUpdate}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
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
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="hidden h-4 w-10 rounded md:block" />
          <Skeleton className="hidden size-9 rounded-lg md:block" />
        </div>
      ))}
    </div>
  )
}

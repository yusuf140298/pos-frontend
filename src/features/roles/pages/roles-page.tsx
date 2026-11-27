import { useState } from "react"
import { CircleAlert, KeyRound, ListChecks, Plus, RefreshCw, Search, SearchX, ShieldCheck, X } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteRoleDialog } from "@/features/roles/components/delete-role-dialog"
import { RoleCard } from "@/features/roles/components/role-card"
import { RoleNameDialog } from "@/features/roles/components/role-name-dialog"
import { RolePermissionsSheet } from "@/features/roles/components/role-permissions-sheet"
import { usePermissionCatalog } from "@/features/roles/hooks/use-permission-catalog"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { roleService } from "@/services/role.service"
import type { Role, RoleListParams } from "@/types/role"

const numberFormatter = new Intl.NumberFormat("id-ID")
/** Cards after this index appear together, so long pages do not animate for too long. */
const MAX_STAGGERED_CARDS = 12

/**
 * Overlays keep their role while closing so the exit animation still shows its content.
 * `session` changes on every opening and is used as the overlay's key, so each opening starts fresh.
 */
interface OverlayState {
  open: boolean
  role: Role | null
  session: number
}

const closedOverlay: OverlayState = { open: false, role: null, session: 0 }

/**
 * Roles as a card grid. Clicking a card opens its permissions in a right-hand overlay panel,
 * where users with role.update can change them. Create, rename and delete use dialogs.
 */
export default function RolesPage() {
  const { can } = useAuth()
  const canCreate = can("role.create")
  const canUpdate = can("role.update")
  const canDelete = can("role.delete")

  const { search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const params: RoleListParams = { search, page, per_page: perPage }
  const { status, data, error, isFetching, reload } = usePaginatedResource(roleService.list, params)
  const catalog = usePermissionCatalog()

  const [sheet, setSheet] = useState<OverlayState>(closedOverlay)
  const [nameDialog, setNameDialog] = useState<OverlayState>(closedOverlay)
  const [deleteDialog, setDeleteDialog] = useState<OverlayState>(closedOverlay)
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const openSheet = (role: Role) => setSheet((current) => ({ open: true, role, session: current.session + 1 }))

  const createButton = canCreate && (
    <Button
      onClick={() => setNameDialog((current) => ({ open: true, role: null, session: current.session + 1 }))}
      className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand"
    >
      <Plus className="size-4" aria-hidden="true" />
      Tambah role
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta
  const catalogSize = catalog.status === "success" ? catalog.names.length : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Role & Permission"
        description="Atur role dan hak akses yang dimiliki setiap pengguna. Pilih role untuk melihat atau mengubah izinnya."
        actions={
          <>
            {can("permission.view") && (
              <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
                <Link to="/permissions">
                  <ListChecks className="size-4" aria-hidden="true" />
                  Kelola permission
                </Link>
              </Button>
            )}
            {createButton}
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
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
            placeholder="Cari nama role…"
            aria-label="Cari nama role"
            maxLength={100}
            className="h-10 rounded-xl bg-card pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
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

        <ul className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {meta && (
            <li className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5">
              <ShieldCheck className="size-4 text-brand" aria-hidden="true" />
              <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span> role
            </li>
          )}
          {catalogSize !== null && (
            <li className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5">
              <KeyRound className="size-4 text-brand" aria-hidden="true" />
              <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(catalogSize)}</span> permission
            </li>
          )}
        </ul>
      </div>

      <section aria-label="Daftar role" aria-busy={isFetching} className="relative">
        {status === "loading" && <CardGridSkeleton />}

        {status === "error" && (
          <div role="alert" className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-16 text-center">
            <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
            <div>
              <p className="font-semibold text-foreground">
                {error?.status === 403 ? "Anda tidak memiliki akses ke data role" : "Data role tidak dapat dimuat"}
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
          <div className="rounded-2xl border border-border bg-card">
            {search !== "" ? (
              <EmptyState
                icon={SearchX}
                title="Tidak ada role yang cocok"
                description={`Tidak ada role dengan nama “${search}”.`}
                action={
                  <Button
                    variant="outline"
                    className="h-10 rounded-xl px-4"
                    onClick={() => {
                      clearSearchInput()
                      updateParams({ q: null })
                    }}
                  >
                    Hapus pencarian
                  </Button>
                }
                className="py-16"
              />
            ) : (
              <EmptyState
                icon={ShieldCheck}
                title="Belum ada role"
                description="Buat role pertama, lalu pilih hak akses yang dimilikinya."
                action={createButton || undefined}
                className="py-16"
              />
            )}
          </div>
        )}

        {status === "success" && items.length > 0 && (
          <ul className={cn("grid gap-4 transition-opacity duration-200 sm:grid-cols-2 xl:grid-cols-3", isFetching && "opacity-60")}>
            {items.map((role, index) => (
              <li
                key={role.id}
                className="animate-in duration-300 ease-out fade-in-0 slide-in-from-bottom-2"
                style={{ animationDelay: `${Math.min(index, MAX_STAGGERED_CARDS) * 40}ms`, animationFillMode: "backwards" }}
              >
                <RoleCard
                  role={role}
                  catalogSize={catalogSize}
                  isSelected={sheet.open && sheet.role?.id === role.id}
                  isHighlighted={role.id === highlightedId}
                  onSelect={openSheet}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {status === "success" && meta && meta.total > 0 && (
        <DataTablePagination
          meta={meta}
          itemLabel="role"
          disabled={isFetching}
          onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
          onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
          className="rounded-2xl border border-border bg-card px-4 py-3.5 sm:px-5"
        />
      )}

      <RolePermissionsSheet
        key={`sheet-${sheet.session}`}
        open={sheet.open}
        onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
        role={sheet.role}
        catalog={catalog}
        canUpdate={canUpdate}
        canDelete={canDelete}
        onSaved={(updated) => {
          setSheet((current) => ({ ...current, role: updated }))
          setHighlightedId(updated.id)
          reload()
        }}
        onRename={(role) => setNameDialog((current) => ({ open: true, role, session: current.session + 1 }))}
        onDelete={(role) => {
          setSheet((current) => ({ ...current, open: false }))
          setDeleteDialog((current) => ({ open: true, role, session: current.session + 1 }))
        }}
      />

      <RoleNameDialog
        key={`name-${nameDialog.session}`}
        open={nameDialog.open}
        onOpenChange={(open) => setNameDialog((current) => ({ ...current, open }))}
        role={nameDialog.role}
        onSaved={(saved, mode) => {
          setNameDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()

          if (mode === "create") {
            openSheet(saved)
          } else {
            setSheet((current) => (current.role?.id === saved.id ? { ...current, role: saved } : current))
          }
        }}
      />

      <DeleteRoleDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        role={deleteDialog.role}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
      />
    </div>
  )
}

function CardGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Memuat data role">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-start gap-3">
            <Skeleton className="size-11 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-32 rounded" />
              <Skeleton className="h-3 w-24 rounded" />
            </div>
          </div>
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-5 w-14 rounded-md" />
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
          <Skeleton className="h-1.5 w-full rounded-full" />
          <Skeleton className="h-4 w-28 rounded" />
        </div>
      ))}
    </div>
  )
}

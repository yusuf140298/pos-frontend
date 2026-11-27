import { useState, type ReactNode } from "react"
import { CircleAlert, KeyRound, Lock, Pencil, Plus, RefreshCw, Search, SearchX, Trash2, X } from "lucide-react"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeletePermissionDialog, PermissionFormDialog } from "@/features/permissions/components/permission-dialogs"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { permissionLabel } from "@/lib/permission-labels"
import { isSystemPermission } from "@/lib/system-permissions"
import { cn } from "@/lib/utils"
import { permissionService, type PermissionListParams } from "@/services/permission.service"
import type { Permission } from "@/types/role"

const numberFormatter = new Intl.NumberFormat("id-ID")
const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

interface OverlayState {
  open: boolean
  permission: Permission | null
  session: number
}

const closedOverlay: OverlayState = { open: false, permission: null, session: 0 }

/**
 * Permission catalog: system permissions (required by the API, read-only) and custom ones,
 * which can be added, renamed and deleted. Assigning them to roles happens on the role page.
 */
export default function PermissionsPage() {
  const { can } = useAuth()
  const canCreate = can("permission.create")
  const canUpdate = can("permission.update")
  const canDelete = can("permission.delete")

  const { search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const params: PermissionListParams = { search, page, per_page: perPage }
  const { status, data, error, isFetching, reload } = usePaginatedResource(permissionService.list, params)

  const [formDialog, setFormDialog] = useState<OverlayState>(closedOverlay)
  const [deleteDialog, setDeleteDialog] = useState<OverlayState>(closedOverlay)
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const createButton = canCreate && (
    <Button
      onClick={() => setFormDialog((current) => ({ open: true, permission: null, session: current.session + 1 }))}
      className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand"
    >
      <Plus className="size-4" aria-hidden="true" />
      Tambah permission
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Daftar Permission"
        description="Izin yang dapat diberikan ke role. Permission sistem dipakai API dan tidak dapat diubah; permission kustom disiapkan untuk modul berikutnya."
        actions={
          <>
            <BackToListButton href="/roles" />
            {createButton}
          </>
        }
      />

      <section aria-label="Daftar permission" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full sm:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => changeSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
              placeholder="Cari nama permission…"
              aria-label="Cari nama permission"
              maxLength={100}
              className="h-10 rounded-xl pr-9 pl-9 font-mono [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput !== "" && (
              <button
                type="button"
                onClick={() => changeSearch("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </form>
          {meta && (
            <p aria-live="polite" className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span> permission
            </p>
          )}
        </div>

        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && (
            <div aria-label="Memuat permission" className="divide-y divide-border">
              {Array.from({ length: 6 }, (_, index) => (
                <div key={index} className="flex items-center gap-4 px-5 py-4">
                  <Skeleton className="h-4 w-40 rounded" />
                  <Skeleton className="h-4 w-28 rounded" />
                  <Skeleton className="ml-auto h-5 w-16 rounded-md" />
                </div>
              ))}
            </div>
          )}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">{error?.status === 403 ? "Anda tidak memiliki akses ke daftar permission" : "Daftar permission tidak dapat dimuat"}</p>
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
            <EmptyState
              icon={search ? SearchX : KeyRound}
              title={search ? "Tidak ada permission yang cocok" : "Belum ada permission"}
              description={search ? `Tidak ada permission dengan nama “${search}”.` : undefined}
              action={
                search ? (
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
                ) : (
                  createButton || undefined
                )
              }
              className="py-16"
            />
          )}

          {status === "success" && items.length > 0 && (
            <div className={cn("overflow-x-auto transition-opacity duration-200", isFetching && "opacity-60")}>
              <Table className="min-w-[640px]">
                <TableHeader>
                  <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                    <TableHead className={cn(headClassName, "pl-5")}>Permission</TableHead>
                    <TableHead className={headClassName}>Arti</TableHead>
                    <TableHead className={cn(headClassName, "w-28")}>Jenis</TableHead>
                    <TableHead className={cn(headClassName, "w-28 text-right")}>Dipakai</TableHead>
                    {(canUpdate || canDelete) && (
                      <TableHead className="w-24 pr-5">
                        <span className="sr-only">Aksi</span>
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((permission) => {
                    const label = permissionLabel(permission.name)
                    const isSystem = isSystemPermission(permission.name)

                    return (
                      <TableRow key={permission.id} className={cn(permission.id === highlightedId && "animate-row-highlight")}>
                        <TableCell className="py-3 pl-5 font-mono text-sm text-foreground">{permission.name}</TableCell>
                        <TableCell className="py-3 text-sm">
                          <span className="font-medium text-foreground">{label.module}</span>
                          <span className="text-muted-foreground"> → {label.action}</span>
                        </TableCell>
                        <TableCell className="py-3">
                          {isSystem ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 text-xs font-medium text-stone-600 ring-1 ring-stone-200 ring-inset">
                              <Lock className="size-3" aria-hidden="true" />
                              Sistem
                            </span>
                          ) : (
                            <span className="rounded-md bg-brand-light px-1.5 py-0.5 text-xs font-medium text-brand-dark ring-1 ring-brand-soft ring-inset">Kustom</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3 text-right text-sm text-muted-foreground tabular-nums">{permission.roles_count ?? 0} role</TableCell>
                        {(canUpdate || canDelete) && (
                          <TableCell className="py-3 pr-5">
                            <div className="flex justify-end gap-1">
                              {canUpdate && (
                                <ActionButton
                                  label={`Ganti nama ${permission.name}`}
                                  tooltip={isSystem ? "Permission sistem tidak dapat diganti nama" : "Ganti nama"}
                                  disabled={isSystem}
                                  onClick={() => setFormDialog((current) => ({ open: true, permission, session: current.session + 1 }))}
                                  className="hover:bg-brand-light hover:text-brand-dark"
                                >
                                  <Pencil className="size-4" aria-hidden="true" />
                                </ActionButton>
                              )}
                              {canDelete && (
                                <ActionButton
                                  label={`Hapus ${permission.name}`}
                                  tooltip={isSystem ? "Permission sistem tidak dapat dihapus" : "Hapus"}
                                  disabled={isSystem}
                                  onClick={() => setDeleteDialog((current) => ({ open: true, permission, session: current.session + 1 }))}
                                  className="hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </ActionButton>
                              )}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="permission"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <PermissionFormDialog
        key={`form-${formDialog.session}`}
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        permission={formDialog.permission}
        onSaved={(saved) => {
          setFormDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()
        }}
      />

      <DeletePermissionDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        permission={deleteDialog.permission}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
      />
    </div>
  )
}

interface ActionButtonProps {
  label: string
  tooltip: string
  disabled: boolean
  onClick: () => void
  className: string
  children: ReactNode
}

/** Icon button whose tooltip also explains why it is disabled. */
function ActionButton({ label, tooltip, disabled, onClick, className, children }: ActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={disabled ? 0 : -1} className="inline-flex rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Button
            variant="ghost"
            size="icon"
            aria-label={disabled ? `${label} (${tooltip})` : label}
            onClick={onClick}
            disabled={disabled}
            className={cn("size-9 rounded-lg text-stone-500", className)}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

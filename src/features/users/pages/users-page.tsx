import { useId, useState } from "react"
import { CircleAlert, Plus, RefreshCw, Search, SearchX, UserCog, X } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { employeeStatuses, isEmployeeStatus } from "@/features/employees/config/employee-status"
import { DeleteUserDialog } from "@/features/users/components/delete-user-dialog"
import { UserFormSheet } from "@/features/users/components/user-form-sheet"
import { UsersTable } from "@/features/users/components/users-table"
import { useRoleOptions, type RoleOptions } from "@/features/users/hooks/use-role-options"
import { useUserAccess } from "@/features/users/lib/user-access"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { userService } from "@/services/user.service"
import type { ManagedUser, UserListParams } from "@/types/user"

const numberFormatter = new Intl.NumberFormat("id-ID")

const statusFilters = [{ value: null, label: "Semua" }, ...employeeStatuses.map(({ value, label }) => ({ value, label }))]
/** Radix Select items cannot use an empty value. */
const ALL_ROLES_VALUE = "__all__"

/**
 * Overlays keep their user while closing so the exit animation still shows its content.
 * `session` changes on every opening and is used as the overlay's key, so each opening starts fresh.
 */
interface OverlayState {
  open: boolean
  user: ManagedUser | null
  session: number
}

const closedOverlay: OverlayState = { open: false, user: null, session: 0 }

/**
 * User accounts: searchable, filterable table; create and edit in a right-hand panel.
 * Filters live in the URL (?q=&role=&status=&page=&per_page=).
 */
export default function UsersPage() {
  const access = useUserAccess()
  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("status")

  const params: UserListParams = {
    search,
    role: searchParams.get("role") || null,
    status: isEmployeeStatus(statusParameter) ? statusParameter : null,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(userService.list, params)
  const roleOptions = useRoleOptions()

  const [formSheet, setFormSheet] = useState<OverlayState>(closedOverlay)
  const [deleteDialog, setDeleteDialog] = useState<OverlayState>(closedOverlay)
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = params.search !== "" || params.role !== null || params.status !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, role: null, status: null })
  }

  const openCreate = () => setFormSheet((current) => ({ open: true, user: null, session: current.session + 1 }))

  const createButton = access.canCreate && (
    <Button onClick={openCreate} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah user
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Manajemen Akun"
        description="Kelola akun login karyawan, role, dan kata sandinya."
        actions={createButton}
      />

      <section aria-label="Daftar user" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {/* Toolbar: search + status on the first row, role filter + result summary on the second. */}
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
                placeholder="Cari username, email, nama, atau NIP…"
                aria-label="Cari user berdasarkan username, email, nama karyawan, atau NIP"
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

            {/* Equal-width segments on phones so all four fit; compact pill from lg up. */}
            <div
              role="group"
              aria-label="Filter status karyawan"
              className="grid w-full shrink-0 grid-cols-4 rounded-xl bg-stone-100 p-1 @3xl/toolbar:inline-grid @3xl/toolbar:w-auto @3xl/toolbar:auto-cols-max @3xl/toolbar:grid-flow-col @3xl/toolbar:grid-cols-none"
            >
              {statusFilters.map(({ value, label }) => {
                const isSelected = params.status === value

                return (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateParams({ status: value })}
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

          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between">
            <RoleFilter options={roleOptions} value={params.role} onChange={(role) => updateParams({ role })} />

            <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-end">
              {meta && (
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span>{" "}
                  {hasFilters ? "user ditemukan" : "user terdaftar"}
                </p>
              )}
              {hasFilters && (
                <Button
                  variant="ghost"
                  onClick={resetFilters}
                  className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150 hover:text-foreground"
                >
                  <X className="size-3.5" aria-hidden="true" />
                  Hapus filter
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-30 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && <TableSkeleton />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  {error?.status === 403 ? "Anda tidak memiliki akses ke data user" : "Data user tidak dapat dimuat"}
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
                title="Tidak ada user yang cocok"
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
                icon={UserCog}
                title="Belum ada akun user"
                description={access.canCreate ? "Buat akun login untuk karyawan aktif." : "Belum ada akun user yang terdaftar."}
                action={createButton || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <UsersTable
                items={items}
                canUpdate={access.canUpdate}
                canDelete={access.canDelete}
                isSelf={access.isSelf}
                canManage={access.canManage}
                onEdit={(user) => setFormSheet((current) => ({ open: true, user, session: current.session + 1 }))}
                onDelete={(user) => setDeleteDialog((current) => ({ open: true, user, session: current.session + 1 }))}
                highlightedId={highlightedId}
              />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="user"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <UserFormSheet
        key={`form-${formSheet.session}`}
        open={formSheet.open}
        onOpenChange={(open) => setFormSheet((current) => ({ ...current, open }))}
        user={formSheet.user}
        roleOptions={roleOptions}
        canAssignRoles={access.canAssignRoles}
        actorIsSuperAdmin={access.actorIsSuperAdmin}
        isSelf={formSheet.user ? access.isSelf(formSheet.user) : false}
        onSaved={(saved) => {
          setFormSheet((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()
        }}
      />

      <DeleteUserDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        user={deleteDialog.user}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
      />
    </div>
  )
}

interface RoleFilterProps {
  options: RoleOptions
  value: string | null
  onChange: (role: string | null) => void
}

/** Role filter; hidden for users who may not list roles. */
function RoleFilter({ options, value, onChange }: RoleFilterProps) {
  const id = useId()

  if (options.status === "forbidden") {
    return null
  }

  const firstLabel = options.status === "loading" ? "Memuat…" : options.status === "error" ? "Gagal memuat" : "Semua role"

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="shrink-0 text-sm text-muted-foreground">
        Role
      </label>
      <Select
        value={value ?? ALL_ROLES_VALUE}
        onValueChange={(next) => onChange(next === ALL_ROLES_VALUE ? null : next)}
        disabled={options.status !== "success"}
      >
        <SelectTrigger
          id={id}
          className={cn("h-9 w-full @xl/toolbar:w-56", value !== null && "border-brand/40 bg-brand-light/50 text-brand-dark hover:border-brand/60")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_ROLES_VALUE}>{firstLabel}</SelectItem>
          {options.items.map((role) => (
            <SelectItem key={role.id} value={role.name}>
              {role.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function TableSkeleton() {
  return (
    <div aria-label="Memuat data user" className="divide-y divide-border">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="w-40 shrink-0 space-y-2">
            <Skeleton className="h-4 w-32 rounded" />
            <Skeleton className="h-3 w-20 rounded" />
          </div>
          <Skeleton className="hidden h-4 w-44 rounded sm:block" />
          <Skeleton className="hidden h-5 w-20 rounded-md md:block" />
          <Skeleton className="ml-auto h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

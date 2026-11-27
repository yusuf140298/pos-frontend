import { useId, useState } from "react"
import { CircleAlert, Plus, RefreshCw, Search, SearchX, Users, X } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteEmployeeDialog } from "@/features/employees/components/delete-employee-dialog"
import { EmployeesTable } from "@/features/employees/components/employees-table"
import { employeeStatuses, isEmployeeStatus } from "@/features/employees/config/employee-status"
import { useReferenceOptions, type ReferenceOptions } from "@/features/employees/hooks/use-reference-options"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { employeeService } from "@/services/employee.service"
import type { Employee, EmployeeListParams } from "@/types/employee"

const numberFormatter = new Intl.NumberFormat("id-ID")

const statusFilters = [{ value: null, label: "Semua" }, ...employeeStatuses.map(({ value, label }) => ({ value, label }))]

function readId(value: string | null): number | null {
  const number = Number(value)

  return Number.isInteger(number) && number > 0 ? number : null
}

/** Navigation state passed back from the create / edit pages. */
interface EmployeesLocationState {
  highlightId?: number
}

interface DeleteDialogState {
  open: boolean
  employee: Employee | null
  session: number
}

/**
 * Employee list with search (NIP, name, email), status / position / job title filters,
 * sort order and pagination. Filters live in the URL; create and edit open their own pages.
 */
export default function EmployeesPage() {
  const { can } = useAuth()
  const canCreate = can("employee.create")
  const canUpdate = can("employee.update")
  const canDelete = can("employee.delete")

  const location = useLocation()
  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } =
    useListUrlState()
  const statusParameter = searchParams.get("status")

  const params: EmployeeListParams = {
    search,
    status: isEmployeeStatus(statusParameter) ? statusParameter : null,
    position_id: readId(searchParams.get("position")),
    job_title_id: readId(searchParams.get("job_title")),
    sort_direction: searchParams.get("sort") === "oldest" ? "asc" : "desc",
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(employeeService.list, params)
  const { positions, jobTitles } = useReferenceOptions()

  const [highlightedId] = useRowHighlight((location.state as EmployeesLocationState | null)?.highlightId ?? null)
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({ open: false, employee: null, session: 0 })

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters =
    params.search !== "" || params.status !== null || params.position_id !== null || params.job_title_id !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null, position: null, job_title: null })
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/employees/create" state={{ listSearch: location.search }}>
        <Plus className="size-4" aria-hidden="true" />
        Tambah karyawan
      </Link>
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Manajemen Karyawan"
        description="Kelola data karyawan, status kepegawaian, posisi, dan jabatan."
        actions={createButton}
      />

      <section aria-label="Daftar karyawan" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        {/* Toolbar: search + status, then position / job title filters with the result summary and sort order. */}
        {/* Container queries: the space depends on the sidebar, not just the viewport. */}
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => changeSearch(event.target.value)}
                onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
                placeholder="Cari NIP, nama, atau email…"
                aria-label="Cari karyawan berdasarkan NIP, nama, atau email"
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
              aria-label="Filter status"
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

          <div className="flex flex-col gap-3 @5xl/toolbar:flex-row @5xl/toolbar:items-center">
            <div className="grid min-w-0 grid-cols-1 gap-3 @xl/toolbar:grid-cols-2 @5xl/toolbar:flex @5xl/toolbar:items-center">
              <ReferenceFilter
                label="Posisi"
                allLabel="Semua posisi"
                options={positions}
                value={params.position_id}
                onChange={(id) => updateParams({ position: id === null ? null : String(id) })}
              />
              <ReferenceFilter
                label="Jabatan"
                allLabel="Semua jabatan"
                options={jobTitles}
                value={params.job_title_id}
                onChange={(id) => updateParams({ job_title: id === null ? null : String(id) })}
              />
            </div>

            <div className="flex min-w-0 flex-col-reverse gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between @5xl/toolbar:ml-auto @5xl/toolbar:justify-end">
              <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-start">
                {meta && (
                  <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
                    <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span>{" "}
                    {hasFilters ? "karyawan ditemukan" : "karyawan terdaftar"}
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

              <span aria-hidden="true" className="hidden h-6 w-px shrink-0 bg-border @5xl/toolbar:block" />

              <FilterSelect
                label="Urutkan"
                value={params.sort_direction === "asc" ? "oldest" : "newest"}
                onChange={(value) => updateParams({ sort: value === "oldest" ? "oldest" : null })}
                options={[
                  { value: "newest", label: "Terbaru ditambahkan" },
                  { value: "oldest", label: "Terlama ditambahkan" },
                ]}
              />
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && (
            <span aria-hidden="true" className="absolute inset-x-0 top-0 z-30 h-0.5 animate-pulse bg-brand" />
          )}

          {status === "loading" && <TableSkeleton />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  {error?.status === 403 ? "Anda tidak memiliki akses ke data karyawan" : "Data karyawan tidak dapat dimuat"}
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
                title="Tidak ada karyawan yang cocok"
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
                icon={Users}
                title="Belum ada karyawan"
                description={
                  canCreate
                    ? "Tambahkan karyawan pertama. Pastikan posisi dan jabatan sudah dibuat."
                    : "Belum ada karyawan yang terdaftar."
                }
                action={createButton || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <EmployeesTable
                items={items}
                canUpdate={canUpdate}
                canDelete={canDelete}
                listSearch={location.search}
                onDelete={(employee) =>
                  setDeleteDialog((current) => ({ open: true, employee, session: current.session + 1 }))
                }
                highlightedId={highlightedId}
              />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="karyawan"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) =>
              updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })
            }
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <DeleteEmployeeDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        employee={deleteDialog.employee}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onMissing={reload}
      />
    </div>
  )
}

/** Value of the "all" option: Radix Select items cannot use an empty string. */
const ALL_VALUE = "all"

interface FilterOption {
  value: string
  label: string
  /** Extra muted text after the label, e.g. "nonaktif". */
  note?: string
}

interface FilterSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  options: FilterOption[]
  /** Highlights the trigger while a non-default value is chosen. */
  isActive?: boolean
  disabled?: boolean
}

/** Labelled dropdown used in the filter bar. */
function FilterSelect({ label, value, onChange, options, isActive = false, disabled = false }: FilterSelectProps) {
  const id = useId()

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-16 shrink-0 text-sm text-muted-foreground @xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          className={cn("h-9 min-w-0 flex-1 @5xl/toolbar:w-48 @5xl/toolbar:flex-none", isActive && "border-brand/40 bg-brand-light/50 text-brand-dark hover:border-brand/60")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
              {option.note && <span className="text-xs font-normal text-muted-foreground"> · {option.note}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

interface ReferenceFilterProps {
  label: string
  allLabel: string
  options: ReferenceOptions
  value: number | null
  onChange: (id: number | null) => void
}

/** Position / job title filter. Hidden for users who may not list that reference data. */
function ReferenceFilter({ label, allLabel, options, value, onChange }: ReferenceFilterProps) {
  if (options.status === "forbidden") {
    return null
  }

  const firstLabel = options.status === "loading" ? "Memuat…" : options.status === "error" ? "Gagal memuat" : allLabel

  return (
    <FilterSelect
      label={label}
      value={value === null ? ALL_VALUE : String(value)}
      onChange={(next) => onChange(next === ALL_VALUE ? null : Number(next))}
      isActive={value !== null}
      disabled={options.status !== "success"}
      options={[
        { value: ALL_VALUE, label: firstLabel },
        ...options.items.map((record) => ({
          value: String(record.id),
          label: record.name,
          note: record.status === "inactive" ? "nonaktif" : undefined,
        })),
      ]}
    />
  )
}

function TableSkeleton() {
  return (
    <div aria-label="Memuat data karyawan" className="divide-y divide-border">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="w-44 shrink-0 space-y-2">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-3 w-20 rounded" />
          </div>
          <div className="hidden flex-1 space-y-2 sm:block">
            <Skeleton className="h-4 w-48 rounded" />
            <Skeleton className="h-3 w-28 rounded" />
          </div>
          <Skeleton className="hidden h-4 w-24 rounded md:block" />
          <Skeleton className="hidden h-4 w-24 rounded lg:block" />
          <Skeleton className="ml-auto h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  )
}

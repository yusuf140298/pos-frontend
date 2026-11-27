import { useId, type ReactNode } from "react"
import { CalendarRange, CircleAlert, PackageMinus, Plus, RefreshCw, Search, SearchX, X } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useCreatorOptions, type CreatorOptions } from "@/features/inventory/hooks/use-creator-options"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import { StockOutsTable } from "@/features/stock-outs/components/stock-outs-table"
import { isStockOutPurpose, stockOutPurposes } from "@/features/stock-outs/config/stock-out-purposes"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { StockOutListParams } from "@/types/inventory"

const numberFormatter = new Intl.NumberFormat("id-ID")
const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const sortOptions = {
  newest: { label: "Tanggal terbaru", sort_by: "transaction_date", sort_direction: "desc" },
  oldest: { label: "Tanggal terlama", sort_by: "transaction_date", sort_direction: "asc" },
  number_desc: { label: "Nomor terbaru", sort_by: "transaction_number", sort_direction: "desc" },
  purpose: { label: "Tujuan", sort_by: "purpose", sort_direction: "asc" },
  recorded_desc: { label: "Terakhir dicatat", sort_by: "created_at", sort_direction: "desc" },
} as const satisfies Record<string, Pick<StockOutListParams, "sort_by" | "sort_direction"> & { label: string }>

type SortOption = keyof typeof sortOptions

function readSort(value: string | null): SortOption {
  return value !== null && value in sortOptions ? (value as SortOption) : "newest"
}

function readDate(value: string | null): string | null {
  return value && DATE_PATTERN.test(value) ? value : null
}

function readId(value: string | null): number | null {
  const number = Number(value)

  return Number.isInteger(number) && number > 0 ? number : null
}

/**
 * Stock-out history: search (number, notes), purpose, date range, recorder and sort. Filters
 * live in the URL. Records are read-only; corrections will come with stock adjustments.
 */
export default function StockOutsPage() {
  const { can } = useAuth()
  const canCreate = can("stock_outs.create")
  const location = useLocation()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const sort = readSort(searchParams.get("sort"))
  const startDate = readDate(searchParams.get("from"))
  const endDate = readDate(searchParams.get("to"))
  const purposeParameter = searchParams.get("purpose")

  const params: StockOutListParams = {
    search,
    purpose: isStockOutPurpose(purposeParameter) ? purposeParameter : null,
    start_date: startDate,
    // A reversed range would be rejected by the API; ignore the end until it is valid.
    end_date: startDate && endDate && endDate < startDate ? null : endDate,
    created_by: readId(searchParams.get("creator")),
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryService.listStockOuts, params)
  const creators = useCreatorOptions()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || startDate !== null || endDate !== null || params.created_by !== null || params.purpose !== null
  const isRangeReversed = startDate !== null && endDate !== null && endDate < startDate

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, from: null, to: null, creator: null, purpose: null })
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/stock-outs/create" state={{ listSearch: location.search }}>
        <Plus className="size-4" aria-hidden="true" />
        Catat barang keluar
      </Link>
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta
  const pageQuantity = items.reduce((total, stockIn) => total + (stockIn.total_qty ?? 0), 0)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Barang Keluar"
        description="Riwayat barang yang mengurangi stok di luar penjualan: rusak, hilang, pemakaian internal, dan lainnya. Transaksi yang sudah disimpan tidak dapat diubah."
        actions={createButton}
      />

      <section aria-label="Daftar barang keluar" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-md">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchInput}
                onChange={(event) => changeSearch(event.target.value)}
                onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
                placeholder="Cari nomor transaksi atau catatan…"
                aria-label="Cari barang keluar berdasarkan nomor transaksi atau catatan"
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

            <LabelledSelect label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === "newest" ? null : value })}>
              {Object.entries(sortOptions).map(([value, option]) => (
                <SelectItem key={value} value={value}>
                  {option.label}
                </SelectItem>
              ))}
            </LabelledSelect>
          </div>

          <div className="grid grid-cols-1 gap-3 @2xl/toolbar:grid-cols-2 @5xl/toolbar:flex @5xl/toolbar:items-center">
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-2.5" role="group" aria-label="Rentang tanggal transaksi">
                <span className="flex w-20 shrink-0 items-center gap-1.5 text-sm text-muted-foreground @5xl/toolbar:w-auto">
                  <CalendarRange className="size-4" aria-hidden="true" />
                  Tanggal
                </span>
                <Input
                  type="date"
                  value={startDate ?? ""}
                  max={endDate ?? undefined}
                  onChange={(event) => updateParams({ from: event.target.value || null })}
                  aria-label="Dari tanggal"
                  className={cn("h-9 min-w-0 flex-1 rounded-lg @5xl/toolbar:w-40 @5xl/toolbar:flex-none", startDate && "border-brand/40 bg-brand-light/50")}
                />
                <span aria-hidden="true" className="text-muted-foreground">
                  –
                </span>
                <Input
                  type="date"
                  value={endDate ?? ""}
                  min={startDate ?? undefined}
                  onChange={(event) => updateParams({ to: event.target.value || null })}
                  aria-label="Sampai tanggal"
                  aria-invalid={isRangeReversed}
                  className={cn("h-9 min-w-0 flex-1 rounded-lg @5xl/toolbar:w-40 @5xl/toolbar:flex-none", endDate && "border-brand/40 bg-brand-light/50")}
                />
              </div>
              {isRangeReversed && (
                <p role="alert" className="mt-1.5 text-xs text-destructive">
                  Tanggal akhir lebih awal dari tanggal mulai, jadi belum dipakai sebagai filter.
                </p>
              )}
            </div>

            <PurposeFilter value={params.purpose} onChange={(purpose) => updateParams({ purpose })} />
            <CreatorFilter options={creators} value={params.created_by} onChange={(id) => updateParams({ creator: id === null ? null : String(id) })} />

            <div className="flex min-h-9 items-center justify-between gap-3 @2xl/toolbar:col-span-2 @5xl/toolbar:ml-auto">
              {meta && (
                <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span> transaksi
                  {items.length > 0 && (
                    <>
                      {" "}
                      · <span className="font-semibold text-foreground tabular-nums">{formatQuantity(pageQuantity)}</span> qty di halaman ini
                    </>
                  )}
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
        </div>

        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && <ListSkeleton />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  {error?.status === 403 ? "Anda tidak memiliki akses ke data barang keluar" : "Data barang keluar tidak dapat dimuat"}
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
                title="Tidak ada transaksi yang cocok"
                description="Coba kata kunci, tujuan, atau rentang tanggal lain."
                action={
                  <Button variant="outline" className="h-10 rounded-xl px-4" onClick={resetFilters}>
                    Hapus filter
                  </Button>
                }
                className="py-16"
              />
            ) : (
              <EmptyState
                icon={PackageMinus}
                title="Belum ada barang keluar"
                description={canCreate ? "Catat barang yang rusak, hilang, atau dipakai sendiri agar stok tetap akurat." : "Belum ada transaksi barang keluar."}
                action={createButton || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <StockOutsTable items={items} listSearch={location.search} />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="transaksi"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>
    </div>
  )
}

function LabelledSelect({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  const id = useId()

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground @3xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-9 min-w-0 flex-1 @3xl/toolbar:w-48 @3xl/toolbar:flex-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent align="end">{children}</SelectContent>
      </Select>
    </div>
  )
}

function PurposeFilter({ value, onChange }: { value: StockOutListParams["purpose"]; onChange: (purpose: string | null) => void }) {
  const id = useId()

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground @5xl/toolbar:w-auto">
        Tujuan
      </label>
      <Select value={value ?? ALL_VALUE} onValueChange={(next) => onChange(next === ALL_VALUE ? null : next)}>
        <SelectTrigger id={id} className={cn("h-9 min-w-0 flex-1 @5xl/toolbar:w-48 @5xl/toolbar:flex-none", value !== null && "border-brand/40 bg-brand-light/50 text-brand-dark")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>Semua tujuan</SelectItem>
          {stockOutPurposes.map((purpose) => (
            <SelectItem key={purpose.value} value={purpose.value}>
              {purpose.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function CreatorFilter({ options, value, onChange }: { options: CreatorOptions; value: number | null; onChange: (id: number | null) => void }) {
  const id = useId()

  if (options.status === "forbidden") {
    return null
  }

  const firstLabel = options.status === "loading" ? "Memuat…" : options.status === "error" ? "Gagal memuat" : "Semua pencatat"

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground @5xl/toolbar:w-auto">
        Dicatat oleh
      </label>
      <Select
        value={value === null ? ALL_VALUE : String(value)}
        onValueChange={(next) => onChange(next === ALL_VALUE ? null : Number(next))}
        disabled={options.status !== "success"}
      >
        <SelectTrigger id={id} className={cn("h-9 min-w-0 flex-1 @5xl/toolbar:w-52 @5xl/toolbar:flex-none", value !== null && "border-brand/40 bg-brand-light/50 text-brand-dark")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{firstLabel}</SelectItem>
          {options.items.map((creator) => (
            <SelectItem key={creator.id} value={String(creator.id)}>
              {creator.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div aria-label="Memuat data barang keluar" className="divide-y divide-border">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-4">
          <Skeleton className="h-4 w-36 rounded" />
          <div className="hidden w-28 space-y-1.5 sm:block">
            <Skeleton className="h-4 w-24 rounded" />
            <Skeleton className="h-3 w-12 rounded" />
          </div>
          <Skeleton className="ml-auto h-4 w-10 rounded" />
          <Skeleton className="h-4 w-16 rounded" />
          <Skeleton className="hidden h-4 w-28 rounded md:block" />
        </div>
      ))}
    </div>
  )
}

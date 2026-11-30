import { useId, useState, type ReactNode } from "react"
import { CircleAlert, Package, Plus, RefreshCw, Search, SearchX, X } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteProductDialog } from "@/features/products/components/delete-product-dialog"
import { ProductsTable } from "@/features/products/components/products-table"
import { useProductReferenceOptions, type ProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { decimalToRupiahInput, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { productService } from "@/services/product.service"
import { inventoryTypes, isItemType, itemTypes } from "@/features/products/lib/inventory-types"
import type { Product, ProductListParams } from "@/types/product"

const numberFormatter = new Intl.NumberFormat("id-ID")
/** Radix Select items cannot use an empty value. */
const ALL_VALUE = "all"

const statusFilters = [
  { value: null, label: "Semua" },
  { value: "1", label: "Aktif" },
  { value: "0", label: "Nonaktif" },
] as const

const sortOptions = {
  newest: { label: "Terbaru ditambahkan", sort_by: "created_at", sort_direction: "desc" },
  oldest: { label: "Terlama ditambahkan", sort_by: "created_at", sort_direction: "asc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  code_asc: { label: "Kode A–Z", sort_by: "code", sort_direction: "asc" },
  price_asc: { label: "Harga terendah", sort_by: "price", sort_direction: "asc" },
  price_desc: { label: "Harga tertinggi", sort_by: "price", sort_direction: "desc" },
  stock_asc: { label: "Stok paling sedikit", sort_by: "stock", sort_direction: "asc" },
  type_asc: { label: "Jenis barang", sort_by: "inventory_type", sort_direction: "asc" },
} as const satisfies Record<string, { label: string; sort_by: string; sort_direction: "asc" | "desc" }>

type SortOption = keyof typeof sortOptions

function readSort(value: string | null): SortOption {
  return value !== null && value in sortOptions ? (value as SortOption) : "newest"
}

function readId(value: string | null): number | null {
  const number = Number(value)

  return Number.isInteger(number) && number > 0 ? number : null
}

function readAmount(value: string | null): number | null {
  if (value === null || value === "") {
    return null
  }

  const number = Number(value)

  return Number.isFinite(number) && number >= 0 ? number : null
}

/** Navigation state passed back from the create / edit pages. */
interface ProductsLocationState {
  highlightId?: number
}

interface DeleteDialogState {
  open: boolean
  product: Product | null
  session: number
}

/**
 * Product master data: search (code, name), status / category / unit / price filters,
 * sort order and pagination. Filters live in the URL; create and edit open their own pages.
 */
export default function ProductsPage() {
  const { can } = useAuth()
  const canCreate = can("products.create")
  const canUpdate = can("products.update")
  const canDelete = can("products.delete")

  const location = useLocation()
  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const activeParameter = searchParams.get("active")
  const typeParameter = searchParams.get("type")
  const inventoryType = isItemType(typeParameter) ? typeParameter : null
  const isLowStock = searchParams.get("low_stock") === "1"
  const sort = readSort(searchParams.get("sort"))
  const { sort_by: sortBy, sort_direction: sortDirection } = sortOptions[sort]

  const params: ProductListParams = {
    search,
    inventory_type: inventoryType,
    low_stock: isLowStock,
    category_id: readId(searchParams.get("category")),
    unit_id: readId(searchParams.get("unit")),
    is_active: activeParameter === "1" ? true : activeParameter === "0" ? false : null,
    min_price: readAmount(searchParams.get("min")),
    max_price: readAmount(searchParams.get("max")),
    sort_by: sortBy,
    sort_direction: sortDirection,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(productService.list, params)
  const { categories, units } = useProductReferenceOptions()

  const [highlightedId] = useRowHighlight((location.state as ProductsLocationState | null)?.highlightId ?? null)
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({ open: false, product: null, session: 0 })
  /** Bumped by "Hapus filter" so the price inputs drop their local text too. */
  const [priceResetKey, setPriceResetKey] = useState(0)

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters =
    params.search !== "" ||
    inventoryType !== null ||
    isLowStock ||
    params.category_id !== null ||
    params.unit_id !== null ||
    params.is_active !== null ||
    params.min_price !== null ||
    params.max_price !== null

  const resetFilters = () => {
    clearSearchInput()
    setPriceResetKey((key) => key + 1)
    updateParams({ q: null, type: null, low_stock: null, category: null, unit: null, active: null, min: null, max: null })
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to={inventoryType ? `/products/create?type=${inventoryType}` : "/products/create"} state={{ listSearch: location.search }}>
        <Plus className="size-4" aria-hidden="true" />
        Tambah barang
      </Link>
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Master Inventory" title="Data Inventory" description="Bahan baku (punya stok dan harga modal) dan barang inventaris (peralatan, perabot) beserta kategori dan satuannya." actions={createButton} />

      <section aria-label="Daftar barang" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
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
                placeholder="Cari kode atau nama barang…"
                aria-label="Cari barang berdasarkan kode atau nama"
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
                const isSelected = (activeParameter === "1" || activeParameter === "0" ? activeParameter : null) === value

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

          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center">
            <div role="group" aria-label="Filter jenis barang" className="grid w-full grid-cols-3 rounded-xl bg-stone-100 p-1 @xl/toolbar:inline-grid @xl/toolbar:w-auto @xl/toolbar:auto-cols-max @xl/toolbar:grid-flow-col @xl/toolbar:grid-cols-none">
              {[null, ...itemTypes].map((type) => {
                const isSelected = inventoryType === type

                return (
                  <button
                    key={type ?? "all"}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateParams({ type, ...(type === "INVENTORY_ASSET" && { low_stock: null }) })}
                    className={cn(
                      "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                    )}
                  >
                    {type ? inventoryTypes[type].label : "Semua jenis"}
                  </button>
                )
              })}
            </div>
            {inventoryType !== "INVENTORY_ASSET" && (
              <button
                type="button"
                aria-pressed={isLowStock}
                onClick={() => updateParams({ low_stock: isLowStock ? null : "1" })}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  isLowStock ? "border-amber-300 bg-amber-50 text-amber-800" : "border-border text-stone-600 hover:bg-stone-50",
                )}
              >
                <CircleAlert className="size-4" aria-hidden="true" />
                Stok menipis
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 @xl/toolbar:grid-cols-2 @5xl/toolbar:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
            <ReferenceFilter
              label="Kategori"
              allLabel="Semua kategori"
              options={categories}
              value={params.category_id}
              onChange={(id) => updateParams({ category: id === null ? null : String(id) })}
            />
            <ReferenceFilter
              label="Satuan"
              allLabel="Semua satuan"
              options={units}
              value={params.unit_id}
              onChange={(id) => updateParams({ unit: id === null ? null : String(id) })}
            />
            <PriceRangeFilter
              key={priceResetKey}
              min={params.min_price}
              max={params.max_price}
              onApply={(min, max) => updateParams({ min: min === null ? null : String(min), max: max === null ? null : String(max) })}
            />
          </div>

          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between">
            <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-start">
              {meta && (
                <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
                  <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(meta.total)}</span>{" "}
                  {hasFilters ? "barang ditemukan" : "barang terdaftar"}
                </p>
              )}
              {hasFilters && (
                <Button variant="ghost" onClick={resetFilters} className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150 hover:text-foreground">
                  <X className="size-3.5" aria-hidden="true" />
                  Hapus filter
                </Button>
              )}
            </div>

            <LabelledSelect label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === "newest" ? null : value })}>
              {Object.entries(sortOptions).map(([value, option]) => (
                <SelectItem key={value} value={value}>
                  {option.label}
                </SelectItem>
              ))}
            </LabelledSelect>
          </div>
        </div>

        <div className="relative" aria-busy={isFetching}>
          {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-30 h-0.5 animate-pulse bg-brand" />}

          {status === "loading" && <TableSkeleton />}

          {status === "error" && (
            <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
              <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  {error?.status === 403 ? "Anda tidak memiliki akses ke data barang" : "Data barang tidak dapat dimuat"}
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
                title="Tidak ada barang yang cocok"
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
                icon={Package}
                title="Belum ada barang"
                description={canCreate ? "Tambahkan barang pertama. Pastikan kategori dan satuan sudah dibuat." : "Belum ada barang yang terdaftar."}
                action={createButton || undefined}
                className="py-16"
              />
            ))}

          {status === "success" && items.length > 0 && (
            <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>
              <ProductsTable
                items={items}
                canUpdate={canUpdate}
                canDelete={canDelete}
                canViewStockCard={can("stock_card.view")}
                listSearch={location.search}
                onDelete={(product) => setDeleteDialog((current) => ({ open: true, product, session: current.session + 1 }))}
                highlightedId={highlightedId}
              />
            </div>
          )}
        </div>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="barang"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <DeleteProductDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        product={deleteDialog.product}
        canDeactivate={canUpdate}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onDeactivated={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onMissing={reload}
      />
    </div>
  )
}

interface LabelledSelectProps {
  label: string
  value: string
  onChange: (value: string) => void
  isActive?: boolean
  disabled?: boolean
  children: ReactNode
}

function LabelledSelect({ label, value, onChange, isActive = false, disabled = false, children }: LabelledSelectProps) {
  const id = useId()

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground @xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange} disabled={disabled}>
        <SelectTrigger
          id={id}
          className={cn("h-9 min-w-0 flex-1 @xl/toolbar:w-52 @xl/toolbar:flex-none", isActive && "border-brand/40 bg-brand-light/50 text-brand-dark hover:border-brand/60")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  )
}

interface ReferenceFilterProps {
  label: string
  allLabel: string
  options: ProductReferenceOptions
  value: number | null
  onChange: (id: number | null) => void
}

/** Category / unit filter; hidden for users who may not list that reference data. */
function ReferenceFilter({ label, allLabel, options, value, onChange }: ReferenceFilterProps) {
  const id = useId()

  if (options.status === "forbidden") {
    return null
  }

  const firstLabel = options.status === "loading" ? "Memuat…" : options.status === "error" ? "Gagal memuat" : allLabel

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground">
        {label}
      </label>
      <Select
        value={value === null ? ALL_VALUE : String(value)}
        onValueChange={(next) => onChange(next === ALL_VALUE ? null : Number(next))}
        disabled={options.status !== "success"}
      >
        <SelectTrigger id={id} className={cn("h-9 min-w-0 flex-1", value !== null && "border-brand/40 bg-brand-light/50 text-brand-dark hover:border-brand/60")}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL_VALUE}>{firstLabel}</SelectItem>
          {options.items.map((option) => (
            <SelectItem key={option.id} value={String(option.id)}>
              {option.name}
              <span className="font-mono text-xs font-normal text-muted-foreground"> · {option.shortName}</span>
              {!option.isActive && <span className="text-xs font-normal text-amber-700"> · nonaktif</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

interface PriceRangeFilterProps {
  min: number | null
  max: number | null
  onApply: (min: number | null, max: number | null) => void
}

/**
 * Minimum / maximum price. Applied on Enter or when a field loses focus (not on every key),
 * and only when the range is valid (maximum not below minimum, as the API requires).
 */
function PriceRangeFilter({ min, max, onApply }: PriceRangeFilterProps) {
  const minId = useId()
  const [minText, setMinText] = useState(() => decimalToRupiahInput(min))
  const [maxText, setMaxText] = useState(() => decimalToRupiahInput(max))
  const [error, setError] = useState<string | null>(null)

  const toAmount = (text: string): number | null => (text === "" ? null : Number(rupiahInputToDecimal(text)))

  const apply = () => {
    const nextMin = toAmount(minText)
    const nextMax = toAmount(maxText)

    if (nextMin !== null && nextMax !== null && nextMax < nextMin) {
      setError("Harga beli maksimum harus sama atau lebih besar dari minimum.")

      return
    }

    setError(null)

    if (nextMin !== min || nextMax !== max) {
      onApply(nextMin, nextMax)
    }
  }

  const inputClassName = "h-9 rounded-lg pl-8 text-right tabular-nums"

  return (
    <div className="min-w-0 @xl/toolbar:col-span-2 @5xl/toolbar:col-span-1">
      <div className="flex min-w-0 items-center gap-2.5">
        <label htmlFor={minId} className="w-20 shrink-0 text-sm whitespace-nowrap text-muted-foreground @5xl/toolbar:w-auto">
          Harga beli
        </label>
        <div className="flex min-w-0 flex-1 items-center gap-2" role="group" aria-label="Rentang harga">
          <div className="relative min-w-0 flex-1 @5xl/toolbar:w-32 @5xl/toolbar:flex-none">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
              Rp
            </span>
            <Input
              id={minId}
              value={minText}
              onChange={(event) => setMinText(formatRupiahInput(event.target.value))}
              onBlur={apply}
              onKeyDown={(event) => event.key === "Enter" && apply()}
              inputMode="decimal"
              placeholder="Min"
              aria-label="Harga beli minimum"
              aria-invalid={Boolean(error)}
              className={inputClassName}
            />
          </div>
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <div className="relative min-w-0 flex-1 @5xl/toolbar:w-32 @5xl/toolbar:flex-none">
            <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
              Rp
            </span>
            <Input
              value={maxText}
              onChange={(event) => setMaxText(formatRupiahInput(event.target.value))}
              onBlur={apply}
              onKeyDown={(event) => event.key === "Enter" && apply()}
              inputMode="decimal"
              placeholder="Maks"
              aria-label="Harga beli maksimum"
              aria-invalid={Boolean(error)}
              className={inputClassName}
            />
          </div>
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-destructive @xl/toolbar:pl-[5.6rem] @5xl/toolbar:pl-0">
          {error}
        </p>
      )}
    </div>
  )
}

function TableSkeleton() {
  return (
    <div aria-label="Memuat data barang" className="divide-y divide-border">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="size-11 shrink-0 rounded-xl" />
          <div className="w-48 shrink-0 space-y-2">
            <Skeleton className="h-4 w-40 rounded" />
            <Skeleton className="h-3 w-20 rounded" />
          </div>
          <Skeleton className="hidden h-4 w-24 rounded sm:block" />
          <Skeleton className="hidden h-5 w-12 rounded-md md:block" />
          <Skeleton className="ml-auto h-4 w-24 rounded" />
        </div>
      ))}
    </div>
  )
}

import { useId } from "react"
import { Boxes, Hash, ScrollText, Search, Wallet, X } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import { ReportResults, TotalTile, reportHeadClassName } from "@/features/inventory-reports/components/report-display"
import { DecimalFilterInput, ReportExportButton, ReportField, ReportSelect, ResetFiltersButton } from "@/features/inventory-reports/components/report-toolbar"
import { isStockStatus, stockStatusDefinition, stockStatuses } from "@/features/inventory-reports/config/report-tabs"
import { readDecimal, readId } from "@/features/inventory-reports/lib/report-params"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { inventoryReportService } from "@/services/inventory-report.service"
import type { StockReportFilters, StockReportItem, StockReportSortBy } from "@/types/inventory-report"

const ALL_VALUE = "all"

const sortOptions = {
  "name-asc": { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  "name-desc": { label: "Nama Z–A", sort_by: "name", sort_direction: "desc" },
  "stock-asc": { label: "Stok paling sedikit", sort_by: "stock", sort_direction: "asc" },
  "stock-desc": { label: "Stok paling banyak", sort_by: "stock", sort_direction: "desc" },
  "inventory_value-desc": { label: "Nilai persediaan tertinggi", sort_by: "inventory_value", sort_direction: "desc" },
  "price-desc": { label: "Harga beli tertinggi", sort_by: "price", sort_direction: "desc" },
  "code-asc": { label: "Kode barang", sort_by: "code", sort_direction: "asc" },
  "created_at-desc": { label: "Terakhir ditambahkan", sort_by: "created_at", sort_direction: "desc" },
} as const satisfies Record<string, { label: string; sort_by: StockReportSortBy; sort_direction: "asc" | "desc" }>

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "name-asc"

function readSort(value: string | null): SortKey {
  return value !== null && value in sortOptions ? (value as SortKey) : DEFAULT_SORT
}

/** Every product with its current stock, purchase price and inventory value. */
export function StockReportPanel() {
  const { can } = useAuth()
  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const { categories, units } = useProductReferenceOptions()
  const ids = { category: useId(), unit: useId(), active: useId(), status: useId(), sort: useId(), min: useId(), max: useId(), threshold: useId() }

  const activeParameter = searchParams.get("active")
  const statusParameter = searchParams.get("status")
  const sort = readSort(searchParams.get("sort"))
  const minStock = readDecimal(searchParams.get("min"))
  const rawMaxStock = readDecimal(searchParams.get("max"))
  const isStockRangeReversed = minStock !== null && rawMaxStock !== null && Number(rawMaxStock) < Number(minStock)
  const threshold = readDecimal(searchParams.get("threshold"))

  const filters: StockReportFilters = {
    search,
    category_id: readId(searchParams.get("category")),
    unit_id: readId(searchParams.get("unit")),
    is_active: activeParameter === "1" ? true : activeParameter === "0" ? false : null,
    stock_status: isStockStatus(statusParameter) ? statusParameter : null,
    min_stock: minStock,
    max_stock: isStockRangeReversed ? null : rawMaxStock,
    low_stock_threshold: threshold,
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.stock, { ...filters, page, per_page: perPage })
  const serverThreshold = data?.lowStockThreshold ?? null
  const canFilterLowStock = threshold !== null || serverThreshold !== null

  const hasFilters =
    search !== "" ||
    filters.category_id !== null ||
    filters.unit_id !== null ||
    filters.is_active !== null ||
    filters.stock_status !== null ||
    minStock !== null ||
    rawMaxStock !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, category: null, unit: null, active: null, status: null, min: null, max: null })
  }

  return (
    <div className="space-y-4">
      <div className="@container/toolbar space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 @2xl/toolbar:flex-row @2xl/toolbar:items-center @2xl/toolbar:justify-between">
          <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @2xl/toolbar:max-w-md">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => changeSearch(event.target.value)}
              onKeyDown={(event) => event.key === "Escape" && searchInput !== "" && changeSearch("")}
              placeholder="Cari kode atau nama barang…"
              aria-label="Cari barang berdasarkan kode atau nama"
              maxLength={100}
              className="h-9 rounded-lg pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput !== "" && (
              <button
                type="button"
                onClick={() => changeSearch("")}
                aria-label="Hapus pencarian"
                className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </form>
          <div className="flex items-center gap-2 @2xl/toolbar:justify-end">
            {hasFilters && <ResetFiltersButton onClick={resetFilters} />}
            <ReportExportButton report="stock" filters={filters} total={data?.meta.total} />
          </div>
        </div>

        <div className="grid gap-3 @xl/toolbar:grid-cols-2 @4xl/toolbar:grid-cols-4">
          <ReportField id={ids.category} label="Kategori">
            <ReportSelect id={ids.category} value={filters.category_id ? String(filters.category_id) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {categories.items.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
          <ReportField id={ids.unit} label="Satuan">
            <ReportSelect id={ids.unit} value={filters.unit_id ? String(filters.unit_id) : ALL_VALUE} onChange={(value) => updateParams({ unit: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua satuan</SelectItem>
              {units.items.map((unit) => (
                <SelectItem key={unit.id} value={String(unit.id)}>
                  {unit.name} ({unit.shortName})
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
          <ReportField id={ids.active} label="Status barang">
            <ReportSelect id={ids.active} value={activeParameter === "1" || activeParameter === "0" ? activeParameter : ALL_VALUE} onChange={(value) => updateParams({ active: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Aktif & nonaktif</SelectItem>
              <SelectItem value="1">Aktif saja</SelectItem>
              <SelectItem value="0">Nonaktif saja</SelectItem>
            </ReportSelect>
          </ReportField>
          <ReportField id={ids.status} label="Kondisi stok">
            <ReportSelect id={ids.status} value={filters.stock_status ?? ALL_VALUE} onChange={(value) => updateParams({ status: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kondisi</SelectItem>
              {stockStatuses.map((stockStatus) => (
                <SelectItem key={stockStatus.value} value={stockStatus.value} disabled={stockStatus.value === "LOW_STOCK" && !canFilterLowStock}>
                  {stockStatus.label}
                  {stockStatus.value === "LOW_STOCK" && !canFilterLowStock && " (isi batas menipis)"}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
          <ReportField id={ids.min} label="Rentang stok" hint={isStockRangeReversed ? <span className="text-red-600">Stok maksimum lebih kecil dari minimum, belum diterapkan.</span> : undefined}>
            <div className="flex items-center gap-2">
              <DecimalFilterInput key={`min-${minStock ?? ""}`} id={ids.min} label="Stok minimum" value={minStock} placeholder="Min" onCommit={(value) => updateParams({ min: value })} />
              <span aria-hidden="true" className="text-muted-foreground">
                –
              </span>
              <DecimalFilterInput
                key={`max-${rawMaxStock ?? ""}`}
                id={ids.max}
                label="Stok maksimum"
                value={rawMaxStock}
                placeholder="Maks"
                invalid={isStockRangeReversed}
                onCommit={(value) => updateParams({ max: value })}
              />
            </div>
          </ReportField>
          <ReportField
            id={ids.threshold}
            label="Batas stok menipis"
            hint={threshold === null && serverThreshold !== null ? `Bawaan sistem: di bawah ${formatQuantity(serverThreshold)}` : "Stok di bawah angka ini dianggap menipis."}
          >
            <DecimalFilterInput
              key={`threshold-${threshold ?? ""}`}
              id={ids.threshold}
              value={threshold}
              placeholder={serverThreshold !== null ? formatQuantity(serverThreshold) : "Contoh: 10"}
              onCommit={(value) => updateParams({ threshold: value, ...(value === null && serverThreshold === null && filters.stock_status === "LOW_STOCK" && { status: null }) })}
            />
          </ReportField>
          <ReportField id={ids.sort} label="Urutan" className="@4xl/toolbar:col-span-2">
            <ReportSelect id={ids.sort} value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
              {Object.entries(sortOptions).map(([key, option]) => (
                <SelectItem key={key} value={key}>
                  {option.label}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
        </div>
      </div>

      <section aria-label="Total laporan stok" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TotalTile icon={Hash} label="Jumlah barang" value={(data?.meta.total ?? 0).toLocaleString("id-ID")} hint={hasFilters ? "Sesuai filter" : "Semua barang"} isLoading={!data} />
        <TotalTile icon={Boxes} label="Total stok" value={formatQuantity(data?.totals.stock ?? 0)} hint={filters.unit_id ? "Satuan terpilih" : "Gabungan semua satuan"} isLoading={!data} />
        <TotalTile
          icon={Wallet}
          label="Nilai persediaan (modal)"
          value={formatRupiah(data?.totals.valuation_value ?? 0)}
          hint="Stok × harga modal rata-rata"
          tone="brand"
          isLoading={!data}
        />
        <TotalTile icon={Wallet} label="Nilai harga acuan" value={formatRupiah(data?.totals.inventory_value ?? 0)} hint="Stok × harga di master barang" isLoading={!data} />
      </section>

      <ReportResults
        label="Laporan stok barang"
        status={status}
        error={error}
        isFetching={isFetching}
        meta={data?.meta}
        isEmpty={data?.items.length === 0}
        hasFilters={hasFilters}
        emptyTitle="Belum ada barang"
        emptyDescription="Tambahkan barang di Master Inventory untuk melihat laporan stok."
        itemLabel="barang"
        onRetry={reload}
        onResetFilters={resetFilters}
        updateParams={updateParams}
      >
        <StockReportTable items={data?.items ?? []} canViewStockCard={can("stock_card.view")} />
      </ReportResults>
    </div>
  )
}

function StockReportTable({ items, canViewStockCard }: { items: StockReportItem[]; canViewStockCard: boolean }) {
  return (
    <div className="overflow-x-auto [scrollbar-width:thin]">
      <table className="w-full min-w-[1180px] caption-bottom text-sm">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className={cn(reportHeadClassName, "pl-5")}>Barang</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[160px]")}>Kategori</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[130px] text-right")}>Stok</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[140px] text-right")}>Harga modal</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[160px] text-right")}>Nilai modal</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[150px] text-right")}>Harga acuan</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[110px]")}>Kondisi</TableHead>
            <TableHead className={cn(reportHeadClassName, "w-[100px]")}>Status</TableHead>
            {canViewStockCard && (
              <TableHead className={cn(reportHeadClassName, "w-[64px] pr-5")}>
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item) => {
            const stockStatus = stockStatusDefinition(item.stock_status)

            return (
              <TableRow key={item.id} className="hover:bg-stone-50">
                <TableCell className="py-3 pl-5">
                  <p className="max-w-[280px] truncate font-medium text-foreground" title={item.name}>
                    {item.name}
                  </p>
                  <p className="font-mono text-xs text-muted-foreground">{item.code}</p>
                </TableCell>
                <TableCell className="py-3">
                  <span className="block max-w-[150px] truncate text-foreground" title={item.category?.name}>
                    {item.category?.name ?? "—"}
                  </span>
                </TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap">
                  <span className={cn("font-semibold tabular-nums", item.stock_status === "OUT_OF_STOCK" ? "text-red-600" : "text-foreground")}>{formatQuantity(item.stock)}</span>{" "}
                  <span className="text-xs text-muted-foreground">{item.unit?.abbreviation}</span>
                  {item.minimum_stock !== null && item.minimum_stock !== undefined && (
                    <span className="block text-[11px] text-muted-foreground">min. {formatQuantity(item.minimum_stock)}</span>
                  )}
                </TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap tabular-nums">
                  {item.average_cost !== null && item.average_cost !== undefined ? formatRupiah(item.average_cost) : <span className="text-xs text-amber-700">Belum ada</span>}
                </TableCell>
                <TableCell className="py-3 text-right font-semibold whitespace-nowrap text-foreground tabular-nums">{formatRupiah(item.valuation_value ?? 0)}</TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatRupiah(item.price)}
                  <span className="block text-[11px]">nilai {formatRupiah(item.inventory_value)}</span>
                </TableCell>
                <TableCell className="py-3">
                  <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", stockStatus.badgeClassName)}>
                    <span className={cn("size-1.5 rounded-full", stockStatus.dotClassName)} aria-hidden="true" />
                    {stockStatus.label}
                  </span>
                </TableCell>
                <TableCell className="py-3">
                  <ActiveStatusBadge status={item.is_active ? "active" : "inactive"} />
                </TableCell>
                {canViewStockCard && (
                  <TableCell className="py-3 pr-5 text-right">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button asChild variant="ghost" size="icon" className="size-8 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark">
                          <Link to={`/stock-card?product=${item.id}`} aria-label={`Kartu stok ${item.name}`}>
                            <ScrollText className="size-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Kartu stok</TooltipContent>
                    </Tooltip>
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </table>
    </div>
  )
}

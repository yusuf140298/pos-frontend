import { useId } from "react"
import { CircleAlert, CircleCheck, Hash, Landmark, Scale, ScrollText, Search, Wallet, X } from "lucide-react"
import { Link } from "react-router-dom"

import { Input } from "@/components/ui/input"
import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import { ReportResults, TotalTile, reportHeadClassName } from "@/features/inventory-reports/components/report-display"
import { ReportField, ReportSelect, ResetFiltersButton } from "@/features/inventory-reports/components/report-toolbar"
import { readId } from "@/features/inventory-reports/lib/report-params"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { formatCalendarDate } from "@/lib/format"
import { useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { inventoryReportService } from "@/services/inventory-report.service"
import type { ValuationCostStatus, ValuationFilters, ValuationSortBy, ValuationSummary } from "@/types/inventory-report"

const ALL_VALUE = "all"

const costStatuses: Record<ValuationCostStatus, { label: string; className: string; hint: string }> = {
  COSTED: { label: "Bernilai", className: "bg-emerald-50 text-emerald-700 ring-emerald-200", hint: "Punya stok dan harga modal" },
  MISSING_COST: { label: "Belum ada harga", className: "bg-amber-50 text-amber-800 ring-amber-200", hint: "Ada stok tapi belum ada harga modal" },
  NO_STOCK: { label: "Tanpa stok", className: "bg-stone-100 text-stone-600 ring-stone-200", hint: "Stok kosong" },
}

const sortOptions = {
  "valuation_value-desc": { label: "Nilai tertinggi", sort_by: "valuation_value", sort_direction: "desc" },
  "name-asc": { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  "code-asc": { label: "Kode barang", sort_by: "code", sort_direction: "asc" },
  "stock-desc": { label: "Stok paling banyak", sort_by: "stock", sort_direction: "desc" },
  "average_cost-desc": { label: "Harga modal tertinggi", sort_by: "average_cost", sort_direction: "desc" },
} as const satisfies Record<string, { label: string; sort_by: ValuationSortBy; sort_direction: "asc" | "desc" }>

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "valuation_value-desc"

const isCostStatus = (value: string | null): value is ValuationCostStatus => value !== null && value in costStatuses

/**
 * Raw materials valued at moving weighted average (GET /inventory/reports/valuation): stock ×
 * average cost per item, and the total reconciled with the inventory account of the general
 * ledger. Every figure is the server's; a difference is reported, never adjusted.
 */
export function ValuationPanel() {
  const { can } = useAuth()
  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const { categories } = useProductReferenceOptions()
  const ids = { category: useId(), status: useId(), sort: useId() }

  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT
  const statusParameter = searchParams.get("cost_status")

  const filters: ValuationFilters = {
    search,
    category_id: readId(searchParams.get("category")),
    is_active: null,
    cost_status: isCostStatus(statusParameter) ? statusParameter : null,
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.valuation, { ...filters, page, per_page: perPage })
  const hasFilters = search !== "" || filters.category_id !== null || filters.cost_status !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, category: null, cost_status: null })
  }

  return (
    <div className="space-y-4">
      {data ? <Reconciliation summary={data.summary} /> : null}

      <div className="@container/toolbar space-y-3 rounded-2xl border border-border bg-card p-4 shadow-soft sm:p-5">
        <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-end">
          <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-sm">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchInput}
              onChange={(event) => changeSearch(event.target.value)}
              placeholder="Cari kode atau nama bahan…"
              aria-label="Cari bahan baku"
              maxLength={100}
              className="h-10 rounded-xl pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
            />
            {searchInput !== "" && (
              <button type="button" onClick={() => changeSearch("")} aria-label="Hapus pencarian" className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </form>
          <div className="grid flex-1 gap-3 @xl/toolbar:grid-cols-3">
            <ReportField id={ids.category} label="Kategori">
              <ReportSelect id={ids.category} value={filters.category_id ? String(filters.category_id) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
                <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
                {categories.items
                  .filter((category) => category.inventoryType !== "INVENTORY_ASSET")
                  .map((category) => (
                    <SelectItem key={category.id} value={String(category.id)}>
                      {category.name}
                    </SelectItem>
                  ))}
              </ReportSelect>
            </ReportField>
            <ReportField id={ids.status} label="Status biaya">
              <ReportSelect id={ids.status} value={filters.cost_status ?? ALL_VALUE} onChange={(value) => updateParams({ cost_status: value === ALL_VALUE ? null : value })}>
                <SelectItem value={ALL_VALUE}>Semua status</SelectItem>
                {(Object.keys(costStatuses) as ValuationCostStatus[]).map((value) => (
                  <SelectItem key={value} value={value}>
                    {costStatuses[value].label}
                  </SelectItem>
                ))}
              </ReportSelect>
            </ReportField>
            <ReportField id={ids.sort} label="Urutkan">
              <ReportSelect id={ids.sort} value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
                {Object.entries(sortOptions).map(([value, option]) => (
                  <SelectItem key={value} value={value}>
                    {option.label}
                  </SelectItem>
                ))}
              </ReportSelect>
            </ReportField>
          </div>
        </div>
        {hasFilters && <ResetFiltersButton onClick={resetFilters} />}
      </div>

      <ReportResults
        label="Valuasi persediaan"
        status={status}
        error={error}
        isFetching={isFetching}
        meta={data?.meta}
        isEmpty={data?.items.length === 0}
        hasFilters={hasFilters}
        emptyTitle="Belum ada bahan baku"
        emptyDescription="Valuasi hanya mencakup bahan baku. Tambahkan bahan baku di Master Inventory."
        itemLabel="bahan"
        onRetry={reload}
        onResetFilters={resetFilters}
        updateParams={updateParams}
      >
        <div className="overflow-x-auto [scrollbar-width:thin]">
          <table className="w-full min-w-[980px] caption-bottom text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(reportHeadClassName, "pl-5")}>Bahan</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[160px]")}>Kategori</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[130px] text-right")}>Stok</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[150px] text-right")}>Harga modal</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[150px] text-right")}>Harga beli terakhir</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[160px] text-right")}>Nilai persediaan</TableHead>
                <TableHead className={cn(reportHeadClassName, "w-[150px] pr-5")}>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(data?.items ?? []).map((item) => {
                const info = costStatuses[item.cost_status]

                return (
                  <TableRow key={item.id} className="hover:bg-stone-50">
                    <TableCell className="py-3 pl-5">
                      {can("stock_card.view") ? (
                        <Link to={`/stock-card?product=${item.id}`} className="inline-flex max-w-[280px] items-center gap-1.5 truncate font-medium text-foreground hover:text-brand-dark hover:underline">
                          {item.name}
                          <ScrollText className="size-3.5 shrink-0 text-stone-400" aria-hidden="true" />
                        </Link>
                      ) : (
                        <p className="max-w-[280px] truncate font-medium text-foreground">{item.name}</p>
                      )}
                      <p className="font-mono text-xs text-muted-foreground">{item.code}</p>
                    </TableCell>
                    <TableCell className="py-3 text-muted-foreground">{item.category?.name ?? "—"}</TableCell>
                    <TableCell className={cn("py-3 text-right whitespace-nowrap tabular-nums", item.stock < 0 && "font-semibold text-red-700")}>
                      {formatQuantity(item.stock)} <span className="text-xs text-muted-foreground">{item.unit?.abbreviation}</span>
                    </TableCell>
                    <TableCell className="py-3 text-right tabular-nums">{item.average_cost !== null ? formatRupiah(item.average_cost) : "—"}</TableCell>
                    <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{item.last_purchase_cost !== null ? formatRupiah(item.last_purchase_cost) : "—"}</TableCell>
                    <TableCell className="py-3 text-right font-semibold tabular-nums">{formatRupiah(item.valuation_value)}</TableCell>
                    <TableCell className="py-3 pr-5">
                      <span title={info.hint} className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", info.className)}>
                        {info.label}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        </div>
      </ReportResults>
    </div>
  )
}

/** Summary of all raw materials (list filters do not apply) and the ledger reconciliation. */
function Reconciliation({ summary }: { summary: ValuationSummary }) {
  const ledger = summary.general_ledger

  return (
    <section aria-label="Ringkasan valuasi" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <TotalTile icon={Wallet} label="Nilai persediaan" value={formatRupiah(summary.valuation_value)} hint={`Rata-rata tertimbang bergerak · per ${formatCalendarDate(summary.as_of)}`} tone="brand" />
        <TotalTile icon={Hash} label="Bahan baku" value={summary.item_count.toLocaleString("id-ID")} hint={`Total stok ${formatQuantity(summary.stock_qty)} (gabungan satuan)`} />
        <TotalTile icon={CircleAlert} label="Stok tanpa harga modal" value={summary.uncosted_items.toLocaleString("id-ID")} hint="Belum ikut ternilai" tone={summary.uncosted_items > 0 ? "warning" : undefined} />
        <TotalTile icon={Scale} label="Stok negatif" value={summary.negative_stock_items.toLocaleString("id-ID")} hint="Perlu dicek" tone={summary.negative_stock_items > 0 ? "out" : undefined} />
      </div>

      <div className={cn("flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between", ledger.is_reconciled ? "border-emerald-200 bg-emerald-50/60" : "border-amber-200 bg-amber-50/70")}>
        <div className="flex gap-3">
          {ledger.is_reconciled ? (
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden="true" />
          )}
          <div>
            <p className="text-sm font-semibold text-foreground">{ledger.is_reconciled ? "Cocok dengan buku besar" : "Belum cocok dengan buku besar"}</p>
            <p className="text-xs text-muted-foreground">
              {ledger.is_reconciled
                ? "Nilai persediaan sama dengan saldo akun Persediaan Bahan Baku (selisih paling banyak Rp 1)."
                : "Penyebab umum: stok bergerak sebelum ada harga modal, stok awal belum dinilai, jurnal manual ke akun persediaan, atau pembulatan. Selisih hanya dilaporkan, tidak disesuaikan otomatis."}
            </p>
          </div>
        </div>
        <dl className="flex shrink-0 gap-5 text-sm">
          <div>
            <dt className="flex items-center gap-1 text-xs text-muted-foreground">
              <Landmark className="size-3" aria-hidden="true" />
              Saldo buku besar
            </dt>
            <dd className="font-semibold tabular-nums">{formatRupiah(ledger.balance)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Selisih</dt>
            <dd className={cn("font-semibold tabular-nums", ledger.is_reconciled ? "text-emerald-700" : "text-amber-800")}>{formatRupiah(ledger.difference)}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}

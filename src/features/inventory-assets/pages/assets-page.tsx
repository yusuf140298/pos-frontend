import { useCallback, useId } from "react"
import { Armchair, Eye, MapPin, Pencil, Plus } from "lucide-react"
import { Link, useLocation } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DateRangeFilter } from "@/features/finance/components/finance-ui"
import { AssetConditionBadge, AssetStatusBadge } from "@/features/inventory-assets/components/asset-ui"
import { assetConditions, describeAssetError } from "@/features/inventory-assets/lib/asset-labels"
import { CodePill, IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { useApiResource } from "@/hooks/use-api-resource"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { inventoryAssetService } from "@/services/inventory-asset.service"
import type { AssetCondition, AssetListParams, AssetSortBy, AssetStatus } from "@/types/asset"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })
const readDate = (value: string | null) => (value && DATE_PATTERN.test(value) ? value : null)

const statusSegments = [
  { value: "ACTIVE", label: "Aktif" },
  { value: "DISPOSED", label: "Dihapuskan" },
  { value: null, label: "Semua" },
]

const sortOptions: Array<{ value: string; label: string; sortBy: AssetSortBy; direction: "asc" | "desc" }> = [
  { value: "newest", label: "Terbaru didaftarkan", sortBy: "created_at", direction: "desc" },
  { value: "code", label: "Kode inventaris", sortBy: "inventory_code", direction: "asc" },
  { value: "acquired", label: "Perolehan terbaru", sortBy: "acquisition_date", direction: "desc" },
  { value: "cost", label: "Harga perolehan tertinggi", sortBy: "acquisition_cost", direction: "desc" },
  { value: "location", label: "Lokasi", sortBy: "location", direction: "asc" },
  { value: "condition", label: "Kondisi", sortBy: "condition", direction: "asc" },
]

/**
 * Inventory asset register: every registered unit / lot of an INVENTORY_ASSET item, with totals
 * by condition and location (acquisition cost, no depreciation). Defaults to active assets.
 */
export default function AssetsPage() {
  const { can } = useAuth()
  const canCreate = can("inventory_assets.create")
  const canUpdate = can("inventory_assets.update")
  const location = useLocation()
  const ids = { category: useId(), condition: useId(), sort: useId() }
  const { categories } = useProductReferenceOptions()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("status")
  // Active by default; "all" shows disposed assets too.
  const status: AssetStatus | null = statusParameter === "all" ? null : statusParameter === "DISPOSED" ? "DISPOSED" : "ACTIVE"
  const conditionParameter = searchParams.get("condition")
  const condition = conditionParameter && conditionParameter in assetConditions ? (conditionParameter as AssetCondition) : null
  const categoryId = Number(searchParams.get("category")) || null
  const locationFilter = searchParams.get("location")
  const from = readDate(searchParams.get("from"))
  const to = readDate(searchParams.get("to"))
  const sort = sortOptions.find((option) => option.value === searchParams.get("sort")) ?? sortOptions[0]

  const params: AssetListParams = {
    search,
    product_id: null,
    category_id: categoryId,
    location: locationFilter,
    condition,
    status,
    is_fixed_asset: null,
    acquired_from: from,
    acquired_to: from && to && to < from ? null : to,
    sort_by: sort.sortBy,
    sort_direction: sort.direction,
    page,
    per_page: perPage,
  }
  const list = usePaginatedResource(inventoryAssetService.list, params)
  const filterKey = JSON.stringify({ ...params, page: 1, per_page: 1 })
  const loadRegister = useCallback((signal: AbortSignal) => inventoryAssetService.register(JSON.parse(filterKey) as AssetListParams, signal), [filterKey])
  const register = useApiResource(loadRegister)
  const [highlightedId] = useRowHighlight((location.state as { highlightId?: number } | null)?.highlightId ?? null)

  useClampPage(page, list.data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || statusParameter !== null || condition !== null || categoryId !== null || locationFilter !== null || from !== null || to !== null
  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null, condition: null, category: null, location: null, from: null, to: null })
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/inventory-assets/create">
        <Plus className="size-4" aria-hidden="true" />
        Daftarkan aset
      </Link>
    </Button>
  )

  const items = list.data?.items ?? []
  const meta = list.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Inventori" title="Aset Inventaris" description="Peralatan, perabot, dan mesin yang dicatat per unit: lokasi, kondisi, perawatan, dan penghapusan. Tidak mengubah stok maupun jurnal." actions={createButton} />

      <section aria-label="Ringkasan register aset" className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
        {register.status === "loading" ? (
          Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-36 rounded-2xl" />)
        ) : !register.data ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 lg:col-span-3">{describeAssetError(register.error, "Ringkasan aset tidak dapat dimuat.")}</p>
        ) : (
          <>
            <div className="rounded-2xl border border-brand/30 bg-brand-light/40 p-4">
              <p className="text-xs font-medium text-muted-foreground">Nilai perolehan</p>
              <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{formatRupiah(register.data.acquisition_cost)}</p>
              <p className="text-xs text-muted-foreground">
                {register.data.asset_count} pendaftaran · {quantityFormatter.format(register.data.quantity)} unit
              </p>
              {register.data.assets_without_cost > 0 && <p className="mt-1 text-xs text-amber-800">{register.data.assets_without_cost} aset belum punya harga perolehan.</p>}
              <p className="mt-2 text-[11px] text-muted-foreground">Sesuai harga perolehan; penyusutan belum dihitung.</p>
            </div>
            <GroupCard title="Per kondisi" rows={register.data.by_condition.map((row) => ({ key: row.key, label: assetConditions[row.key as AssetCondition]?.label ?? row.key, count: row.asset_count, cost: row.acquisition_cost }))} onSelect={(key) => updateParams({ condition: key })} />
            <GroupCard title="Per lokasi" icon rows={register.data.by_location.map((row) => ({ key: row.key, label: row.key || "Tanpa lokasi", count: row.asset_count, cost: row.acquisition_cost }))} onSelect={(key) => key && updateParams({ location: key })} />
          </>
        )}
      </section>

      <section aria-label="Daftar aset" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari kode, nomor seri, merek, lokasi, barang…" label="Cari aset" />
            <SegmentFilter label="Filter status" options={statusSegments} value={statusParameter === "all" ? null : status} onChange={(value) => updateParams({ status: value === null ? "all" : value === "ACTIVE" ? null : value })} />
          </div>
          <div className="grid gap-3 @xl/toolbar:grid-cols-2 @4xl/toolbar:grid-cols-4">
            <ToolbarSelect id={ids.category} label="Kategori" value={categoryId ? String(categoryId) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {categories.items
                .filter((category) => category.inventoryType !== "RAW_MATERIAL")
                .map((category) => (
                  <SelectItem key={category.id} value={String(category.id)}>
                    {category.name}
                  </SelectItem>
                ))}
            </ToolbarSelect>
            <ToolbarSelect id={ids.condition} label="Kondisi" value={condition ?? ALL_VALUE} onChange={(value) => updateParams({ condition: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kondisi</SelectItem>
              {(Object.keys(assetConditions) as AssetCondition[]).map((value) => (
                <SelectItem key={value} value={value}>
                  {assetConditions[value].label}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <ToolbarSelect id={ids.sort} label="Urutkan" value={sort.value} onChange={(value) => updateParams({ sort: value === sortOptions[0].value ? null : value })}>
              {sortOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <DateRangeFilter from={from} to={to} onChange={(changes) => updateParams({ ...(changes.from !== undefined && { from: changes.from }), ...(changes.to !== undefined && { to: changes.to }) })} />
          </div>
          {locationFilter && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              Lokasi: <span className="font-medium text-foreground">{locationFilter}</span>
              <button type="button" onClick={() => updateParams({ location: null })} className="text-xs font-medium text-brand-dark hover:underline">
                hapus
              </button>
            </p>
          )}
          <ResultSummary total={meta?.total} noun="aset" hasFilters={hasFilters} onReset={resetFilters} />
        </div>

        <ListBody
          status={list.status}
          error={list.error}
          isFetching={list.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="aset"
          emptyIcon={Armchair}
          emptyDescription={canCreate ? "Daftarkan peralatan pertama. Pastikan barangnya sudah dibuat di Master Inventory dengan jenis Barang inventaris." : "Belum ada aset yang didaftarkan."}
          emptyAction={createButton || undefined}
          onRetry={list.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-275 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Aset</TableHead>
                  <TableHead className={cn(headClassName, "w-40")}>Lokasi</TableHead>
                  <TableHead className={cn(headClassName, "w-24 text-right")}>Jumlah</TableHead>
                  <TableHead className={cn(headClassName, "w-32")}>Perolehan</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Harga perolehan</TableHead>
                  <TableHead className={cn(headClassName, "w-36")}>Kondisi</TableHead>
                  <TableHead className={cn(headClassName, "w-24 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((asset) => (
                  <TableRow key={asset.id} className={cn("hover:bg-stone-50", asset.id === highlightedId && "animate-row-highlight", asset.status === "DISPOSED" && "text-muted-foreground")}>
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <Link to={`/inventory-assets/${asset.id}`} className="block truncate font-medium text-foreground hover:text-brand-dark hover:underline">
                        {asset.product.name}
                      </Link>
                      <span className="flex flex-wrap items-center gap-1.5">
                        <CodePill value={asset.inventory_code} />
                        {[asset.brand, asset.model].filter(Boolean).join(" ") && <span className="truncate text-xs text-muted-foreground">{[asset.brand, asset.model].filter(Boolean).join(" ")}</span>}
                        {asset.is_fixed_asset && <span className="rounded bg-violet-50 px-1.5 text-[11px] font-medium text-violet-700">Aset tetap</span>}
                      </span>
                    </TableCell>
                    <TableCell className="py-3">{asset.location ?? <span className="text-muted-foreground">—</span>}</TableCell>
                    <TableCell className="py-3 text-right tabular-nums">
                      {quantityFormatter.format(asset.quantity)} <span className="text-xs text-muted-foreground">{asset.product.unit?.abbreviation}</span>
                    </TableCell>
                    <TableCell className="py-3 whitespace-nowrap">{formatCalendarDate(asset.acquisition_date) ?? "—"}</TableCell>
                    <TableCell className="py-3 text-right font-semibold tabular-nums">{asset.acquisition_cost !== null ? formatRupiah(asset.acquisition_cost) : <span className="text-xs font-normal text-amber-700">Belum diisi</span>}</TableCell>
                    <TableCell className="py-3">{asset.status === "DISPOSED" ? <AssetStatusBadge status="DISPOSED" /> : <AssetConditionBadge condition={asset.condition} />}</TableCell>
                    <TableCell className="py-3 pr-5">
                      <div className="flex justify-end gap-1">
                        <IconAction
                          icon={Eye}
                          label={`Detail ${asset.inventory_code}`}
                          tooltip="Detail & riwayat"
                          asChild={
                            <Link to={`/inventory-assets/${asset.id}`} aria-label={`Detail ${asset.inventory_code}`}>
                              <Eye className="size-4" aria-hidden="true" />
                            </Link>
                          }
                        />
                        {canUpdate && asset.status === "ACTIVE" && (
                          <IconAction
                            icon={Pencil}
                            label={`Edit ${asset.inventory_code}`}
                            tooltip="Edit / pindahkan"
                            asChild={
                              <Link to={`/inventory-assets/${asset.id}/edit`} aria-label={`Edit ${asset.inventory_code}`}>
                                <Pencil className="size-4" aria-hidden="true" />
                              </Link>
                            }
                          />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {list.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="aset"
            disabled={list.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>
    </div>
  )
}

function GroupCard({ title, rows, onSelect, icon = false }: { title: string; rows: Array<{ key: string; label: string; count: number; cost: number }>; onSelect: (key: string) => void; icon?: boolean }) {
  const max = Math.max(1, ...rows.map((row) => row.cost))

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Belum ada data.</p>
      ) : (
        <ul className="mt-2 space-y-1.5">
          {rows.slice(0, 5).map((row) => (
            <li key={row.key || "none"}>
              <button type="button" onClick={() => onSelect(row.key)} className="group block w-full rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-1 truncate group-hover:text-brand-dark">
                    {icon && <MapPin className="size-3 shrink-0 text-stone-400" aria-hidden="true" />}
                    {row.label}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {row.count} · {formatRupiah(row.cost)}
                  </span>
                </span>
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-stone-100">
                  <span className="block h-full rounded-full bg-brand/70" style={{ width: `${(row.cost / max) * 100}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

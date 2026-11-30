import { useCallback, useId, useMemo, useState, type ReactNode } from "react"
import { ArrowDownToLine, ArrowUpFromLine, CalendarRange, CircleAlert, Flag, PackageSearch, RefreshCw, Repeat, ScrollText, X } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { StockCardProductSelect } from "@/features/stock-card/components/stock-card-product-select"
import { isMovementType, movementReferenceRoute, movementTypeDefinition, movementTypes } from "@/features/stock-card/config/movement-types"
import { useApiResource } from "@/hooks/use-api-resource"
import { DEFAULT_PER_PAGE, useListUrlState } from "@/hooks/use-list-url-state"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { StockCardParams, StockMovement } from "@/types/inventory"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

function readDate(value: string | null): string | null {
  return value && DATE_PATTERN.test(value) ? value : null
}

/**
 * Stock card (kartu stok): the ledger of one product with opening stock, totals in and out,
 * closing stock and a running balance. The product and filters live in the URL
 * (?product=&from=&to=&type=&sort=), so a card can be bookmarked or shared.
 */
export default function StockCardPage() {
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const productId = Number(searchParams.get("product")) || null
  const [isChoosing, setIsChoosing] = useState(false)

  const startDate = readDate(searchParams.get("from"))
  const endDate = readDate(searchParams.get("to"))
  const typeParameter = searchParams.get("type")

  const params: StockCardParams = {
    start_date: startDate,
    end_date: startDate && endDate && endDate < startDate ? null : endDate,
    movement_type: isMovementType(typeParameter) ? typeParameter : null,
    sort_direction: searchParams.get("sort") === "desc" ? "desc" : "asc",
    page,
    per_page: perPage,
  }
  const paramsKey = JSON.stringify(params)

  const chooseProduct = (id: number) => {
    setIsChoosing(false)
    updateParams({ product: String(id) })
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Kartu Stok"
        description="Riwayat keluar-masuk satu barang beserta saldo stoknya, dari barang masuk, barang keluar, dan penyesuaian stok."
      />

      {productId === null || isChoosing ? (
        <section className="rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
          <div className="mx-auto max-w-xl space-y-4 text-center">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-brand-light text-brand ring-1 ring-brand-soft">
              <ScrollText className="size-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Pilih barang</h2>
              <p className="mt-1 text-sm text-muted-foreground">Cari barang untuk melihat kartu stoknya. Barang nonaktif tetap bisa dilihat riwayatnya.</p>
            </div>
            <div className="text-left">
              <StockCardProductSelect autoFocus onSelect={(product) => chooseProduct(product.id)} />
            </div>
            {isChoosing && (
              <Button variant="ghost" onClick={() => setIsChoosing(false)} className="h-9 rounded-lg px-3 text-muted-foreground">
                Batal
              </Button>
            )}
          </div>
        </section>
      ) : (
        <StockCardView
          key={productId}
          productId={productId}
          params={params}
          paramsKey={paramsKey}
          rawEndDate={endDate}
          updateParams={updateParams}
          onChangeProduct={() => setIsChoosing(true)}
        />
      )}
    </div>
  )
}

interface StockCardViewProps {
  productId: number
  params: StockCardParams
  paramsKey: string
  /** End date as in the URL, also when it is before the start date (then not applied). */
  rawEndDate: string | null
  updateParams: (changes: Record<string, string | null>) => void
  onChangeProduct: () => void
}

function StockCardView({ productId, params, paramsKey, rawEndDate, updateParams, onChangeProduct }: StockCardViewProps) {
  const { can } = useAuth()
  const typeId = useId()
  const sortId = useId()

  // paramsKey is the JSON of params, so it changes exactly when a request parameter does.
  const load = useCallback(
    (signal: AbortSignal) => inventoryService.getStockCard(productId, JSON.parse(paramsKey) as StockCardParams, signal),
    [productId, paramsKey],
  )
  const { status, data: card, error, reload } = useApiResource(load)

  const hasFilters = params.start_date !== null || rawEndDate !== null || params.movement_type !== null
  const isRangeReversed = params.start_date !== null && rawEndDate !== null && rawEndDate < params.start_date

  const periodLabel = useMemo(() => {
    if (!params.start_date && !params.end_date) {
      return "Semua waktu"
    }

    const format = (value: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`))

    return `${params.start_date ? format(params.start_date) : "Awal"} – ${params.end_date ? format(params.end_date) : "sekarang"}`
  }, [params.start_date, params.end_date])

  if (status === "loading" && !card) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat kartu stok">
        <Skeleton className="h-28 rounded-2xl" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    )
  }

  if (status === "error" || !card) {
    return (
      <div className="rounded-2xl border border-border bg-card">
        <EmptyState
          icon={error?.status === 404 ? PackageSearch : CircleAlert}
          title={error?.status === 404 ? "Barang tidak ditemukan" : "Kartu stok tidak dapat dimuat"}
          description={error?.status === 404 ? "Barang ini tidak ada atau sudah dihapus." : error?.message}
          action={
            <div className="flex gap-2">
              <Button variant="outline" className="h-10 rounded-xl px-4" onClick={onChangeProduct}>
                Pilih barang lain
              </Button>
              {error?.status !== 404 && (
                <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Coba lagi
                </Button>
              )}
            </div>
          }
          className="py-16"
        />
      </div>
    )
  }

  const { product, summary, movements, meta } = card
  const unit = product.unit?.abbreviation ?? ""

  return (
    <>
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft sm:flex-row sm:items-center">
        <ProductThumbnail src={product.image_url} className="size-16 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-semibold text-foreground">{product.name}</h2>
          <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="font-mono">{product.code}</span>
            {product.category && <span>{product.category.name}</span>}
            {product.unit && <span>Satuan {product.unit.name}</span>}
            {!product.is_active && <span className="text-amber-700">Nonaktif</span>}
          </p>
        </div>
        <div className="flex items-center gap-4 sm:text-right">
          <div>
            <p className="text-xs text-muted-foreground">Stok saat ini</p>
            <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {formatQuantity(summary.current_stock)} <span className="text-sm font-normal text-muted-foreground">{unit}</span>
            </p>
          </div>
          <Button variant="outline" onClick={onChangeProduct} className="h-10 gap-2 rounded-xl px-3">
            <Repeat className="size-4" aria-hidden="true" />
            Ganti barang
          </Button>
        </div>
      </section>

      <div className="@container/toolbar flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 @4xl/toolbar:flex-row @4xl/toolbar:items-center">
        <div className="flex min-w-0 items-center gap-2.5" role="group" aria-label="Periode">
          <span className="flex w-20 shrink-0 items-center gap-1.5 text-sm text-muted-foreground @4xl/toolbar:w-auto">
            <CalendarRange className="size-4" aria-hidden="true" />
            Periode
          </span>
          <Input
            type="date"
            value={params.start_date ?? ""}
            onChange={(event) => updateParams({ from: event.target.value || null })}
            aria-label="Dari tanggal"
            className="h-9 min-w-0 flex-1 rounded-lg @4xl/toolbar:w-40 @4xl/toolbar:flex-none"
          />
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <Input
            type="date"
            value={rawEndDate ?? ""}
            min={params.start_date ?? undefined}
            onChange={(event) => updateParams({ to: event.target.value || null })}
            aria-label="Sampai tanggal"
            aria-invalid={isRangeReversed}
            className="h-9 min-w-0 flex-1 rounded-lg @4xl/toolbar:w-40 @4xl/toolbar:flex-none"
          />
        </div>

        <FilterSelect id={typeId} label="Jenis" value={params.movement_type ?? ALL_VALUE} onChange={(value) => updateParams({ type: value === ALL_VALUE ? null : value })}>
          <SelectItem value={ALL_VALUE}>Semua jenis</SelectItem>
          {movementTypes.map((type) => (
            <SelectItem key={type.value} value={type.value}>
              {type.label}
            </SelectItem>
          ))}
        </FilterSelect>

        <FilterSelect id={sortId} label="Urutan" value={params.sort_direction} onChange={(value) => updateParams({ sort: value === "desc" ? "desc" : null })}>
          <SelectItem value="asc">Terlama dulu</SelectItem>
          <SelectItem value="desc">Terbaru dulu</SelectItem>
        </FilterSelect>

        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => updateParams({ from: null, to: null, type: null })}
            className="h-9 gap-1.5 self-start rounded-lg px-3 text-muted-foreground @4xl/toolbar:ml-auto @4xl/toolbar:self-auto"
          >
            <X className="size-3.5" aria-hidden="true" />
            Hapus filter
          </Button>
        )}
      </div>

      <section aria-label={`Ringkasan periode ${periodLabel}`} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile icon={Flag} label="Stok awal" value={formatQuantity(summary.opening_stock)} unit={unit} hint={summary.opening_value !== undefined ? `Nilai ${formatRupiah(summary.opening_value)}` : periodLabel} />
        <SummaryTile icon={ArrowDownToLine} label="Total masuk" value={`+${formatQuantity(summary.total_in)}`} unit={unit} tone="in" hint={summary.value_in !== undefined ? `Nilai ${formatRupiah(summary.value_in)}` : undefined} />
        <SummaryTile icon={ArrowUpFromLine} label="Total keluar" value={`−${formatQuantity(summary.total_out)}`} unit={unit} tone="out" hint={summary.value_out !== undefined ? `Nilai ${formatRupiah(summary.value_out)}` : undefined} />
        <SummaryTile
          icon={ScrollText}
          label="Stok akhir"
          value={formatQuantity(summary.closing_stock)}
          unit={unit}
          hint={summary.closing_value !== undefined ? `Nilai ${formatRupiah(summary.closing_value)}` : "Stok awal + masuk − keluar"}
          emphasize
        />
      </section>

      {summary.average_cost !== undefined && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-2xl border border-border bg-card px-5 py-3 text-sm text-muted-foreground">
          <span>
            Harga modal rata-rata: <span className="font-semibold text-foreground">{summary.average_cost !== null ? `${formatRupiah(summary.average_cost)} / ${unit}` : "belum ada"}</span>
          </span>
          <span>
            Nilai stok saat ini: <span className="font-semibold text-foreground">{summary.current_value !== null && summary.current_value !== undefined ? formatRupiah(summary.current_value) : "—"}</span>
          </span>
          {(summary.uncosted_movements ?? 0) > 0 && (
            <span className="text-amber-800">{summary.uncosted_movements} pergerakan tercatat sebelum barang punya harga modal, jadi bernilai Rp 0.</span>
          )}
        </p>
      )}

      <section aria-label="Riwayat pergerakan stok" className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-soft", status === "loading" && "opacity-60")}>
        {movements.length === 0 ? (
          <EmptyState
            icon={ScrollText}
            title="Tidak ada pergerakan"
            description={hasFilters ? "Tidak ada pergerakan stok pada periode atau jenis ini." : "Barang ini belum pernah masuk, keluar, atau disesuaikan."}
            className="py-14"
          />
        ) : (
          <MovementsTable movements={movements} unit={unit} canOpen={can} />
        )}

        {meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="pergerakan"
            disabled={status === "loading"}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>
    </>
  )
}

function FilterSelect({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm text-muted-foreground @4xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-9 min-w-0 flex-1 @4xl/toolbar:w-52 @4xl/toolbar:flex-none">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  )
}

interface SummaryTileProps {
  icon: typeof Flag
  label: string
  value: string
  unit: string
  hint?: string
  tone?: "in" | "out"
  emphasize?: boolean
}

function SummaryTile({ icon: Icon, label, value, unit, hint, tone, emphasize = false }: SummaryTileProps) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4", emphasize ? "border-brand/30 bg-brand-light/40" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", tone === "in" ? "text-emerald-600" : tone === "out" ? "text-red-500" : "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 truncate text-lg font-semibold tracking-tight tabular-nums",
          tone === "in" ? "text-emerald-700" : tone === "out" ? "text-red-600" : emphasize ? "text-brand-dark" : "text-foreground",
        )}
      >
        {value} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
      </p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function MovementsTable({ movements, unit, canOpen }: { movements: StockMovement[]; unit: string; canOpen: (permission?: string) => boolean }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <Table className="min-w-[1180px]">
          <TableHeader>
            <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
              <TableHead className={cn(headClassName, "w-36 pl-5")}>Tanggal</TableHead>
              <TableHead className={cn(headClassName, "w-44")}>No. transaksi</TableHead>
              <TableHead className={cn(headClassName, "w-40")}>Jenis</TableHead>
              <TableHead className={headClassName}>Keterangan</TableHead>
              <TableHead className={cn(headClassName, "w-24 text-right")}>Masuk</TableHead>
              <TableHead className={cn(headClassName, "w-24 text-right")}>Keluar</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Saldo</TableHead>
              <TableHead className={cn(headClassName, "w-32 text-right")}>Nilai</TableHead>
              <TableHead className={cn(headClassName, "w-36 text-right")}>Saldo nilai</TableHead>
              <TableHead className={cn(headClassName, "w-36 pr-5")}>Oleh</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.map((movement) => {
              const date = formatTransactionDate(movement.date)
              const type = movementTypeDefinition(movement.movement_type)
              const TypeIcon = type.icon
              const reference = movementReferenceRoute(movement.reference_type, movement.reference_id)
              const balance = movement.balance_after ?? movement.stock_after

              return (
                <TableRow key={movement.id}>
                  <TableCell className="py-3 pl-5">
                    {date ? (
                      <time dateTime={movement.date ?? undefined} title={date.full} className="flex flex-col leading-tight">
                        <span className="text-foreground">{date.date}</span>
                        <span className="text-xs text-muted-foreground">{date.time}</span>
                      </time>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="py-3">
                    {reference && canOpen(reference.permission) ? (
                      <Link to={reference.href} className="rounded font-mono text-sm font-medium text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                        {movement.transaction_number}
                      </Link>
                    ) : (
                      <span className="font-mono text-sm text-foreground">{movement.transaction_number}</span>
                    )}
                  </TableCell>
                  <TableCell className="py-3">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", type.badgeClassName)}>
                      <TypeIcon className="size-3.5" aria-hidden="true" />
                      {type.shortLabel}
                    </span>
                  </TableCell>
                  <TableCell className="max-w-0 py-3">
                    <p className="truncate text-sm text-foreground" title={movement.description}>
                      {movement.description}
                    </p>
                  </TableCell>
                  <TableCell className="py-3 text-right font-medium text-emerald-700 tabular-nums">{movement.qty_in > 0 ? `+${formatQuantity(movement.qty_in)}` : "—"}</TableCell>
                  <TableCell className="py-3 text-right font-medium text-red-600 tabular-nums">{movement.qty_out > 0 ? `−${formatQuantity(movement.qty_out)}` : "—"}</TableCell>
                  <TableCell className="py-3 text-right font-semibold text-foreground tabular-nums">
                    {formatQuantity(balance)} <span className="text-xs font-normal text-muted-foreground">{unit}</span>
                  </TableCell>
                  <TableCell className="py-3 text-right tabular-nums">
                    {movement.total_cost !== null && movement.total_cost !== undefined ? (
                      <>
                        <span className={movement.qty_in > 0 ? "text-emerald-700" : "text-red-600"}>{formatRupiah(movement.total_cost)}</span>
                        {movement.unit_cost !== null && movement.unit_cost !== undefined && <span className="block text-[11px] text-muted-foreground">@ {formatRupiah(movement.unit_cost)}</span>}
                      </>
                    ) : (
                      <span className="text-xs text-amber-700">Tanpa nilai</span>
                    )}
                  </TableCell>
                  <TableCell className="py-3 text-right font-semibold tabular-nums">{movement.balance_value_after !== undefined ? formatRupiah(movement.balance_value_after) : "—"}</TableCell>
                  <TableCell className="max-w-0 py-3 pr-5">
                    <p className="truncate text-sm text-muted-foreground">{movement.created_by?.name ?? "—"}</p>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {movements.map((movement) => {
          const date = formatTransactionDate(movement.date)
          const type = movementTypeDefinition(movement.movement_type)
          const balance = movement.balance_after ?? movement.stock_after

          return (
            <li key={movement.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="font-mono text-sm font-medium text-foreground">{movement.transaction_number}</p>
                <p className="text-xs text-muted-foreground">
                  {type.shortLabel} · {date ? `${date.date} ${date.time}` : "—"}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{movement.description}</p>
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className={cn("text-sm font-semibold", movement.qty_in > 0 ? "text-emerald-700" : "text-red-600")}>
                  {movement.qty_in > 0 ? `+${formatQuantity(movement.qty_in)}` : `−${formatQuantity(movement.qty_out)}`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Saldo {formatQuantity(balance)} {unit}
                </p>
                {movement.balance_value_after !== undefined && <p className="text-xs text-muted-foreground">Nilai {formatRupiah(movement.balance_value_after)}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

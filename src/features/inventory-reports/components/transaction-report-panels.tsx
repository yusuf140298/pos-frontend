import { useId, useState, type ReactNode } from "react"
import { ArrowDownToLine, ArrowUpFromLine, CalendarRange, Hash, Scale } from "lucide-react"

import { SelectItem } from "@/components/ui/select"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useCreatorOptions } from "@/features/inventory/hooks/use-creator-options"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import {
  ReportDateCell,
  ReportDocumentLink,
  ReportProductCell,
  ReportProductFilter,
  ReportResults,
  TotalTile,
  reportHeadClassName,
} from "@/features/inventory-reports/components/report-display"
import { PeriodFilter, ReportExportButton, ReportField, ReportSelect, ResetFiltersButton } from "@/features/inventory-reports/components/report-toolbar"
import { formatPeriod, readDate, readId } from "@/features/inventory-reports/lib/report-params"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { movementReferenceRoute, movementTypeDefinition, movementTypes, isMovementType } from "@/features/stock-card/config/movement-types"
import { AdjustmentTypeBadge } from "@/features/stock-adjustments/components/adjustment-type-badge"
import { adjustmentTypeDefinition, adjustmentTypes, isAdjustmentType } from "@/features/stock-adjustments/config/adjustment-types"
import { StockOutPurposeBadge } from "@/features/stock-outs/components/stock-out-purpose-badge"
import { isStockOutPurpose, stockOutPurposes } from "@/features/stock-outs/config/stock-out-purposes"
import { useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { inventoryReportService } from "@/services/inventory-report.service"
import type { ApiError, PaginationMeta } from "@/types/api"
import type { InventoryProduct, StockMovement } from "@/types/inventory"
import type { AdjustmentReportItem, ExportableReport, StockInReportItem, StockOutReportItem, TransactionReportFilters } from "@/types/inventory-report"

const ALL_VALUE = "all"

/** Shared URL state of the transaction reports: ?from=&to=&product=&category=&creator=&type=. */
function useTransactionFilters() {
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const startDate = readDate(searchParams.get("from"))
  const rawEndDate = readDate(searchParams.get("to"))

  const filters: TransactionReportFilters = {
    start_date: startDate,
    end_date: startDate && rawEndDate && rawEndDate < startDate ? null : rawEndDate,
    product_id: readId(searchParams.get("product")),
    category_id: readId(searchParams.get("category")),
    created_by: readId(searchParams.get("creator")),
  }
  const type = searchParams.get("type")
  const hasFilters = startDate !== null || rawEndDate !== null || filters.product_id !== null || filters.category_id !== null || filters.created_by !== null || type !== null

  return {
    filters,
    type,
    rawEndDate,
    hasFilters,
    pagination: { page, per_page: perPage },
    updateParams,
    resetFilters: () => updateParams({ from: null, to: null, product: null, category: null, creator: null, type: null }),
  }
}

type TransactionFilterState = ReturnType<typeof useTransactionFilters>

interface TransactionToolbarProps {
  state: TransactionFilterState
  report: ExportableReport
  /** Filters sent to the export, including the report-specific type. */
  exportFilters: TransactionReportFilters
  total: number | undefined
  /** Name of the filtered product, taken from the current rows when possible. */
  productName: string | null
  /** The report-specific select (purpose, adjustment type, movement type). */
  typeField?: ReactNode
}

function TransactionToolbar({ state, report, exportFilters, total, productName, typeField }: TransactionToolbarProps) {
  const { can } = useAuth()
  const { categories } = useProductReferenceOptions()
  const creators = useCreatorOptions()
  const ids = { product: useId(), category: useId(), creator: useId() }
  const [pickedProduct, setPickedProduct] = useState<{ id: number; name: string } | null>(null)
  const { filters, rawEndDate, hasFilters, updateParams, resetFilters } = state

  return (
    <div className="@container/toolbar space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-col gap-3 @4xl/toolbar:flex-row @4xl/toolbar:items-end @4xl/toolbar:justify-between">
        <PeriodFilter startDate={filters.start_date} rawEndDate={rawEndDate} onChange={({ from, to }) => updateParams({ ...(from !== undefined && { from }), ...(to !== undefined && { to }) })} />
        <div className="flex items-center gap-2 @4xl/toolbar:justify-end">
          {hasFilters && <ResetFiltersButton onClick={resetFilters} />}
          <ReportExportButton report={report} filters={exportFilters} total={total} />
        </div>
      </div>

      <div className="grid gap-3 @xl/toolbar:grid-cols-2 @4xl/toolbar:grid-cols-4">
        {can("products.view") && (
          <ReportField label="Barang">
            <ReportProductFilter
              id={ids.product}
              productId={filters.product_id}
              productName={productName ?? (pickedProduct?.id === filters.product_id ? pickedProduct.name : null)}
              onChange={(product) => {
                setPickedProduct(product)
                updateParams({ product: product ? String(product.id) : null })
              }}
            />
          </ReportField>
        )}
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
        {creators.status !== "forbidden" && (
          <ReportField id={ids.creator} label="Dicatat oleh">
            <ReportSelect id={ids.creator} value={filters.created_by ? String(filters.created_by) : ALL_VALUE} onChange={(value) => updateParams({ creator: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua pengguna</SelectItem>
              {creators.items.map((creator) => (
                <SelectItem key={creator.id} value={String(creator.id)}>
                  {creator.name}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
        )}
        {typeField}
      </div>
    </div>
  )
}

interface ReportTableCardProps {
  state: TransactionFilterState
  label: string
  itemLabel: string
  emptyTitle: string
  emptyDescription: string
  result: { status: "loading" | "success" | "error"; error: ApiError | null; isFetching: boolean; reload: () => void; meta: PaginationMeta | undefined; isEmpty: boolean }
  children: ReactNode
}

function ReportTableCard({ state, label, itemLabel, emptyTitle, emptyDescription, result, children }: ReportTableCardProps) {
  return (
    <ReportResults
      label={label}
      status={result.status}
      error={result.error}
      isFetching={result.isFetching}
      meta={result.meta}
      isEmpty={result.isEmpty}
      hasFilters={state.hasFilters}
      emptyTitle={emptyTitle}
      emptyDescription={emptyDescription}
      itemLabel={itemLabel}
      onRetry={result.reload}
      onResetFilters={state.resetFilters}
      updateParams={state.updateParams}
    >
      <div className="overflow-x-auto [scrollbar-width:thin]">{children}</div>
    </ReportResults>
  )
}

/** Unit of the filtered product, or a note that the total mixes units. */
function totalUnit(productId: number | null, product: InventoryProduct | undefined): { unit?: string; hint: string } {
  return productId !== null && product?.unit ? { unit: product.unit.abbreviation, hint: "Barang terpilih" } : { hint: "Gabungan semua satuan" }
}

function CreatorCell({ name }: { name: string | undefined }) {
  return <p className="max-w-[160px] truncate text-sm text-muted-foreground">{name ?? "—"}</p>
}

function Head({ className, children }: { className?: string; children?: ReactNode }) {
  return <TableHead className={cn(reportHeadClassName, className)}>{children}</TableHead>
}

export function StockInReportPanel() {
  const state = useTransactionFilters()
  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.stockIn, { ...state.filters, ...state.pagination })
  const firstProduct = data?.items[0]?.product
  const quantity = totalUnit(state.filters.product_id, firstProduct)

  return (
    <div className="space-y-4">
      <TransactionToolbar
        state={state}
        report="stock-in"
        exportFilters={state.filters}
        total={data?.meta.total}
        productName={state.filters.product_id !== null ? (firstProduct?.name ?? null) : null}
      />

      <section aria-label="Total barang masuk" className="grid gap-3 sm:grid-cols-3">
        <TotalTile icon={ArrowDownToLine} label="Total masuk" value={`+${formatQuantity(data?.totals.qty ?? 0)}`} unit={quantity.unit} hint={quantity.hint} tone="in" isLoading={!data} />
        <TotalTile icon={Hash} label="Baris barang" value={(data?.meta.total ?? 0).toLocaleString("id-ID")} hint="Satu baris per barang per transaksi" isLoading={!data} />
        <TotalTile icon={CalendarRange} label="Periode" value={formatPeriod(state.filters.start_date, state.filters.end_date)} />
      </section>

      <ReportTableCard
        state={state}
        label="Laporan barang masuk"
        itemLabel="baris"
        emptyTitle="Belum ada barang masuk"
        emptyDescription="Transaksi barang masuk yang dicatat akan muncul di sini."
        result={{ status, error, isFetching, reload, meta: data?.meta, isEmpty: data?.items.length === 0 }}
      >
        <table className="w-full min-w-[880px] caption-bottom text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <Head className="w-[130px] pl-5">Tanggal</Head>
              <Head className="w-[170px]">No. transaksi</Head>
              <Head>Barang</Head>
              <Head className="w-[140px] text-right">Jumlah</Head>
              <Head className="w-[170px] pr-5">Dicatat oleh</Head>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item: StockInReportItem) => (
              <TableRow key={item.id} className="hover:bg-stone-50">
                <TableCell className="py-3 pl-5">
                  <ReportDateCell value={item.transaction_date} />
                </TableCell>
                <TableCell className="py-3">
                  <ReportDocumentLink number={item.transaction_number} href={`/stock-ins/${item.stock_in_id}`} permission="stock_ins.view" />
                </TableCell>
                <TableCell className="py-3">
                  <ReportProductCell product={item.product} />
                </TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap">
                  <span className="font-semibold text-emerald-700 tabular-nums">+{formatQuantity(item.qty)}</span>{" "}
                  <span className="text-xs text-muted-foreground">{item.product?.unit?.abbreviation}</span>
                </TableCell>
                <TableCell className="py-3 pr-5">
                  <CreatorCell name={item.created_by?.name} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </table>
      </ReportTableCard>
    </div>
  )
}

export function StockOutReportPanel() {
  const state = useTransactionFilters()
  const typeId = useId()
  const purpose = isStockOutPurpose(state.type) ? state.type : null
  const filters = { ...state.filters, purpose }
  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.stockOut, { ...filters, ...state.pagination })
  const firstProduct = data?.items[0]?.product
  const quantity = totalUnit(state.filters.product_id, firstProduct)

  return (
    <div className="space-y-4">
      <TransactionToolbar
        state={state}
        report="stock-out"
        exportFilters={filters}
        total={data?.meta.total}
        productName={state.filters.product_id !== null ? (firstProduct?.name ?? null) : null}
        typeField={
          <ReportField id={typeId} label="Tujuan">
            <ReportSelect id={typeId} value={purpose ?? ALL_VALUE} onChange={(value) => state.updateParams({ type: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua tujuan</SelectItem>
              {stockOutPurposes.map((definition) => (
                <SelectItem key={definition.value} value={definition.value}>
                  {definition.label}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
        }
      />

      <section aria-label="Total barang keluar" className="grid gap-3 sm:grid-cols-3">
        <TotalTile icon={ArrowUpFromLine} label="Total keluar" value={`−${formatQuantity(data?.totals.qty ?? 0)}`} unit={quantity.unit} hint={quantity.hint} tone="out" isLoading={!data} />
        <TotalTile icon={Hash} label="Baris barang" value={(data?.meta.total ?? 0).toLocaleString("id-ID")} hint="Satu baris per barang per transaksi" isLoading={!data} />
        <TotalTile icon={CalendarRange} label="Periode" value={formatPeriod(state.filters.start_date, state.filters.end_date)} />
      </section>

      <ReportTableCard
        state={state}
        label="Laporan barang keluar"
        itemLabel="baris"
        emptyTitle="Belum ada barang keluar"
        emptyDescription="Transaksi barang keluar yang dicatat akan muncul di sini."
        result={{ status, error, isFetching, reload, meta: data?.meta, isEmpty: data?.items.length === 0 }}
      >
        <table className="w-full min-w-[1080px] caption-bottom text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <Head className="w-[130px] pl-5">Tanggal</Head>
              <Head className="w-[170px]">No. transaksi</Head>
              <Head className="w-[170px]">Tujuan</Head>
              <Head>Barang</Head>
              <Head className="w-[120px] text-right">Jumlah</Head>
              <Head className="w-[150px] text-right">Stok sebelum → sesudah</Head>
              <Head className="w-[160px] pr-5">Dicatat oleh</Head>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item: StockOutReportItem) => (
              <TableRow key={item.id} className="hover:bg-stone-50">
                <TableCell className="py-3 pl-5">
                  <ReportDateCell value={item.transaction_date} />
                </TableCell>
                <TableCell className="py-3">
                  <ReportDocumentLink number={item.transaction_number} href={`/stock-outs/${item.stock_out_id}`} permission="stock_outs.view" />
                </TableCell>
                <TableCell className="py-3">
                  <StockOutPurposeBadge purpose={item.purpose} label={item.purpose_label} />
                </TableCell>
                <TableCell className="py-3">
                  <ReportProductCell product={item.product} />
                </TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap">
                  <span className="font-semibold text-red-600 tabular-nums">−{formatQuantity(item.qty)}</span>{" "}
                  <span className="text-xs text-muted-foreground">{item.product?.unit?.abbreviation}</span>
                </TableCell>
                <TableCell className="py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                  {formatQuantity(item.stock_before)} → <span className="font-medium text-foreground">{formatQuantity(item.stock_after)}</span>
                </TableCell>
                <TableCell className="py-3 pr-5">
                  <CreatorCell name={item.created_by?.name} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </table>
      </ReportTableCard>
    </div>
  )
}

export function AdjustmentReportPanel() {
  const state = useTransactionFilters()
  const typeId = useId()
  const adjustmentType = isAdjustmentType(state.type) ? state.type : null
  const filters = { ...state.filters, adjustment_type: adjustmentType }
  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.adjustment, { ...filters, ...state.pagination })
  const firstProduct = data?.items[0]?.product
  const quantity = totalUnit(state.filters.product_id, firstProduct)

  const totalLabel = adjustmentType === "INCREASE" ? "Total penambahan" : adjustmentType === "DECREASE" ? "Total pengurangan" : "Total selisih"
  const totalHint = adjustmentType === null ? "Penambahan dan pengurangan dijumlahkan tanpa tanda" : quantity.hint
  const totalSign = adjustmentType === null ? "" : adjustmentTypeDefinition(adjustmentType).sign

  return (
    <div className="space-y-4">
      <TransactionToolbar
        state={state}
        report="adjustment"
        exportFilters={filters}
        total={data?.meta.total}
        productName={state.filters.product_id !== null ? (firstProduct?.name ?? null) : null}
        typeField={
          <ReportField id={typeId} label="Jenis penyesuaian">
            <ReportSelect id={typeId} value={adjustmentType ?? ALL_VALUE} onChange={(value) => state.updateParams({ type: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua jenis</SelectItem>
              {adjustmentTypes.map((definition) => (
                <SelectItem key={definition.value} value={definition.value}>
                  {definition.label}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
        }
      />

      <section aria-label="Total penyesuaian stok" className="grid gap-3 sm:grid-cols-3">
        <TotalTile
          icon={Scale}
          label={totalLabel}
          value={`${totalSign}${formatQuantity(data?.totals.adjustment_qty ?? 0)}`}
          unit={quantity.unit}
          hint={totalHint}
          tone={adjustmentType === "INCREASE" ? "in" : adjustmentType === "DECREASE" ? "out" : undefined}
          isLoading={!data}
        />
        <TotalTile icon={Hash} label="Barang disesuaikan" value={(data?.meta.total ?? 0).toLocaleString("id-ID")} hint="Satu baris per barang per penyesuaian" isLoading={!data} />
        <TotalTile icon={CalendarRange} label="Periode" value={formatPeriod(state.filters.start_date, state.filters.end_date)} />
      </section>

      <ReportTableCard
        state={state}
        label="Laporan penyesuaian stok"
        itemLabel="baris"
        emptyTitle="Belum ada penyesuaian stok"
        emptyDescription="Hasil stock opname yang dicatat akan muncul di sini."
        result={{ status, error, isFetching, reload, meta: data?.meta, isEmpty: data?.items.length === 0 }}
      >
        <table className="w-full min-w-[1180px] caption-bottom text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <Head className="w-[130px] pl-5">Tanggal</Head>
              <Head className="w-[170px]">No. transaksi</Head>
              <Head className="w-[160px]">Jenis</Head>
              <Head>Barang</Head>
              <Head className="w-[100px] text-right">Stok sistem</Head>
              <Head className="w-[100px] text-right">Stok fisik</Head>
              <Head className="w-[110px] text-right">Selisih</Head>
              <Head className="w-[200px]">Alasan</Head>
              <Head className="w-[150px] pr-5">Dicatat oleh</Head>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((item: AdjustmentReportItem) => {
              const definition = adjustmentTypeDefinition(item.adjustment_type)

              return (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell className="py-3 pl-5">
                    <ReportDateCell value={item.transaction_date} />
                  </TableCell>
                  <TableCell className="py-3">
                    <ReportDocumentLink number={item.transaction_number} href={`/stock-adjustments/${item.stock_adjustment_id}`} permission="stock_adjustments.view" />
                  </TableCell>
                  <TableCell className="py-3">
                    <AdjustmentTypeBadge type={item.adjustment_type} />
                  </TableCell>
                  <TableCell className="py-3">
                    <ReportProductCell product={item.product} />
                  </TableCell>
                  <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{formatQuantity(item.system_stock)}</TableCell>
                  <TableCell className="py-3 text-right font-medium text-foreground tabular-nums">{formatQuantity(item.actual_stock)}</TableCell>
                  <TableCell className="py-3 text-right whitespace-nowrap">
                    <span className={cn("font-semibold tabular-nums", item.adjustment_type === "INCREASE" ? "text-emerald-700" : "text-red-600")}>
                      {definition.sign}
                      {formatQuantity(item.adjustment_qty)}
                    </span>{" "}
                    <span className="text-xs text-muted-foreground">{item.product?.unit?.abbreviation}</span>
                  </TableCell>
                  <TableCell className="py-3">
                    <p className="max-w-[200px] truncate text-sm text-foreground" title={item.reason}>
                      {item.reason}
                    </p>
                    {item.notes && (
                      <p className="max-w-[200px] truncate text-xs text-muted-foreground" title={item.notes}>
                        {item.notes}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="py-3 pr-5">
                    <CreatorCell name={item.created_by?.name} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </table>
      </ReportTableCard>
    </div>
  )
}

export function MovementReportPanel() {
  const state = useTransactionFilters()
  const typeId = useId()
  const movementType = isMovementType(state.type) ? state.type : null
  const filters = { ...state.filters, movement_type: movementType }
  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryReportService.movements, { ...filters, ...state.pagination })
  const firstProduct = data?.items[0]?.product
  const quantity = totalUnit(state.filters.product_id, firstProduct)
  const netChange = (data?.totals.qty_in ?? 0) - (data?.totals.qty_out ?? 0)

  return (
    <div className="space-y-4">
      <TransactionToolbar
        state={state}
        report="movements"
        exportFilters={filters}
        total={data?.meta.total}
        productName={state.filters.product_id !== null ? (firstProduct?.name ?? null) : null}
        typeField={
          <ReportField id={typeId} label="Jenis pergerakan">
            <ReportSelect id={typeId} value={movementType ?? ALL_VALUE} onChange={(value) => state.updateParams({ type: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua jenis</SelectItem>
              {movementTypes.map((definition) => (
                <SelectItem key={definition.value} value={definition.value}>
                  {definition.label}
                </SelectItem>
              ))}
            </ReportSelect>
          </ReportField>
        }
      />

      <section aria-label="Total pergerakan stok" className="grid gap-3 sm:grid-cols-3">
        <TotalTile icon={ArrowDownToLine} label="Total masuk" value={`+${formatQuantity(data?.totals.qty_in ?? 0)}`} unit={quantity.unit} hint={quantity.hint} tone="in" isLoading={!data} />
        <TotalTile icon={ArrowUpFromLine} label="Total keluar" value={`−${formatQuantity(data?.totals.qty_out ?? 0)}`} unit={quantity.unit} hint={quantity.hint} tone="out" isLoading={!data} />
        <TotalTile
          icon={Scale}
          label="Perubahan bersih"
          value={`${netChange > 0 ? "+" : netChange < 0 ? "−" : ""}${formatQuantity(Math.abs(netChange))}`}
          unit={quantity.unit}
          hint={`${(data?.meta.total ?? 0).toLocaleString("id-ID")} pergerakan · ${formatPeriod(state.filters.start_date, state.filters.end_date)}`}
          tone="brand"
          isLoading={!data}
        />
      </section>

      <ReportTableCard
        state={state}
        label="Laporan pergerakan stok"
        itemLabel="pergerakan"
        emptyTitle="Belum ada pergerakan stok"
        emptyDescription="Barang masuk, barang keluar, dan penyesuaian stok akan tercatat di sini."
        result={{ status, error, isFetching, reload, meta: data?.meta, isEmpty: data?.items.length === 0 }}
      >
        <table className="w-full min-w-[1100px] caption-bottom text-sm">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <Head className="w-[130px] pl-5">Tanggal</Head>
              <Head className="w-[170px]">No. transaksi</Head>
              <Head className="w-[150px]">Jenis</Head>
              <Head>Barang</Head>
              <Head className="w-[100px] text-right">Masuk</Head>
              <Head className="w-[100px] text-right">Keluar</Head>
              <Head className="w-[150px] text-right">Stok sebelum → sesudah</Head>
              <Head className="w-[150px] pr-5">Dicatat oleh</Head>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.items ?? []).map((movement: StockMovement) => {
              const type = movementTypeDefinition(movement.movement_type)
              const TypeIcon = type.icon
              const reference = movementReferenceRoute(movement.reference_type, movement.reference_id)

              return (
                <TableRow key={movement.id} className="hover:bg-stone-50">
                  <TableCell className="py-3 pl-5">
                    <ReportDateCell value={movement.date} />
                  </TableCell>
                  <TableCell className="py-3">
                    <ReportDocumentLink number={movement.transaction_number} href={reference?.href ?? null} permission={reference?.permission ?? null} />
                  </TableCell>
                  <TableCell className="py-3">
                    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", type.badgeClassName)}>
                      <TypeIcon className="size-3.5" aria-hidden="true" />
                      {type.shortLabel}
                    </span>
                  </TableCell>
                  <TableCell className="py-3">
                    <ReportProductCell product={movement.product} />
                  </TableCell>
                  <TableCell className="py-3 text-right font-medium text-emerald-700 tabular-nums">{movement.qty_in > 0 ? `+${formatQuantity(movement.qty_in)}` : "—"}</TableCell>
                  <TableCell className="py-3 text-right font-medium text-red-600 tabular-nums">{movement.qty_out > 0 ? `−${formatQuantity(movement.qty_out)}` : "—"}</TableCell>
                  <TableCell className="py-3 text-right whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatQuantity(movement.stock_before)} → <span className="font-medium text-foreground">{formatQuantity(movement.stock_after)}</span>{" "}
                    <span className="text-xs">{movement.product?.unit?.abbreviation}</span>
                  </TableCell>
                  <TableCell className="py-3 pr-5">
                    <CreatorCell name={movement.created_by?.name} />
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </table>
      </ReportTableCard>
    </div>
  )
}

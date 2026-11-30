import { useCallback, type ReactNode } from "react"
import { CalendarClock, CircleAlert, ClipboardList, Lock, PackageSearch, Plus, RefreshCw, Sigma, StickyNote, Truck, UserRound, Wallet, type LucideIcon } from "lucide-react"
import { Link, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { PurchasePaymentMethod, StockIn } from "@/types/inventory"

const paymentLabels: Record<PurchasePaymentMethod, string> = { CASH: "Tunai", BANK: "Transfer bank", CREDIT: "Tempo (utang usaha)" }

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

export default function StockInDetailPage() {
  const { stockInId } = useParams()
  const { can } = useAuth()
  const listHref = useListReturnHref("/stock-ins")
  const id = Number(stockInId)

  const loadStockIn = useCallback((signal: AbortSignal) => inventoryService.getStockIn(id, signal), [id])
  const { status, data: stockIn, error, reload } = useApiResource(loadStockIn)

  if (status === "loading") {
    return <DetailSkeleton />
  }

  if (status === "error" || !stockIn) {
    return (
      <div className="rounded-2xl border border-border bg-card">
        {error?.status === 404 ? (
          <EmptyState
            icon={PackageSearch}
            title="Transaksi tidak ditemukan"
            description="Transaksi barang masuk ini tidak ada."
            action={
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke daftar</Link>
              </Button>
            }
            className="py-20"
          />
        ) : (
          <EmptyState
            icon={CircleAlert}
            title="Transaksi tidak dapat dimuat"
            description={error?.message}
            action={
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            }
            className="py-20"
          />
        )}
      </div>
    )
  }

  const transactionDate = formatTransactionDate(stockIn.transaction_date)
  const recordedAt = formatTransactionDate(stockIn.created_at)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Barang Masuk"
        title={stockIn.transaction_number}
        description={transactionDate ? `Diterima ${transactionDate.full}` : undefined}
        actions={
          <>
            <BackToListButton href={listHref} />
            {can("stock_ins.create") && (
              <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Link to="/stock-ins/create">
                  <Plus className="size-4" aria-hidden="true" />
                  Catat baru
                </Link>
              </Button>
            )}
          </>
        }
      />

      <section aria-label="Ringkasan transaksi" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile icon={CalendarClock} label="Tanggal transaksi" value={transactionDate ? transactionDate.date : "—"} hint={transactionDate?.time} />
        <SummaryTile icon={UserRound} label="Dicatat oleh" value={stockIn.created_by?.name ?? "—"} hint={stockIn.created_by?.username ? `@${stockIn.created_by.username}` : undefined} />
        <SummaryTile icon={ClipboardList} label="Jenis barang" value={String(stockIn.items_count ?? stockIn.items?.length ?? 0)} hint="produk berbeda" />
        <SummaryTile icon={Sigma} label="Total qty masuk" value={formatQuantity(stockIn.total_qty ?? 0)} hint="dalam satuan dasar" emphasize />
      </section>

      {stockIn.total_cost !== null && stockIn.total_cost !== undefined ? (
        <section aria-label="Data pembelian" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <SummaryTile icon={Wallet} label="Total pembelian" value={formatRupiah(stockIn.total_cost)} hint="sudah dijurnal" emphasize />
          <SummaryTile icon={Truck} label="Pemasok" value={stockIn.supplier_name ?? "—"} />
          <SummaryTile icon={Wallet} label="Pembayaran" value={stockIn.payment_method ? paymentLabels[stockIn.payment_method] : "—"} />
        </section>
      ) : (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          Barang masuk ini dicatat tanpa harga beli, jadi tidak memperbarui harga modal rata-rata dan tidak membuat jurnal pembelian.
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex gap-3 rounded-2xl border border-border bg-card px-5 py-4">
          <StickyNote className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Catatan</p>
            <p className={cn("mt-1 text-sm whitespace-pre-line", stockIn.notes ? "text-foreground" : "text-muted-foreground italic")}>
              {stockIn.notes || "Tanpa catatan"}
            </p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl border border-border bg-stone-50 px-5 py-4 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
          <p>
            Transaksi ini permanen dan tidak dapat diubah atau dihapus agar riwayat stok tetap utuh.
            {recordedAt && <> Dicatat di sistem pada {recordedAt.full}.</>}
          </p>
        </div>
      </div>

      <ItemsCard stockIn={stockIn} />
    </div>
  )
}

function SummaryTile({ icon: Icon, label, value, hint, emphasize = false }: { icon: LucideIcon; label: string; value: string; hint?: string; emphasize?: boolean }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4", emphasize ? "border-brand/30 bg-brand-light/40" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", emphasize ? "text-brand" : "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      <p className={cn("mt-1.5 truncate text-lg font-semibold tracking-tight text-foreground tabular-nums", emphasize && "text-brand-dark")} title={value}>
        {value}
      </p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ItemsCard({ stockIn }: { stockIn: StockIn }) {
  const items = stockIn.items ?? []

  return (
    <section aria-labelledby="stock-in-items-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
        <h2 id="stock-in-items-title" className="text-[15px] font-semibold text-foreground">
          Daftar barang
        </h2>
        <p className="text-xs text-muted-foreground">“Stok saat ini” adalah stok terbaru, bukan stok saat transaksi ini dicatat.</p>
      </div>

      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "w-12 pl-5")}>No.</TableHead>
            <TableHead className={headClassName}>Barang</TableHead>
            <TableHead className={cn(headClassName, "w-40")}>Kategori</TableHead>
            <TableHead className={cn(headClassName, "w-28")}>Satuan</TableHead>
            <TableHead className={cn(headClassName, "w-32 text-right")}>Qty masuk</TableHead>
            <TableHead className={cn(headClassName, "w-36 text-right")}>Harga / satuan</TableHead>
            <TableHead className={cn(headClassName, "w-36 text-right")}>Subtotal</TableHead>
            <TableHead className={cn(headClassName, "w-32 pr-5 text-right")}>Stok saat ini</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((item, index) => (
            <TableRow key={item.id}>
              <TableCell className="py-3 pl-5 text-muted-foreground tabular-nums">{index + 1}</TableCell>
              <TableCell className="max-w-0 py-3">
                <div className="flex items-center gap-3">
                  <ProductThumbnail src={item.product?.image_url ?? null} className="size-10" />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">{item.product?.name ?? "—"}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">{item.product?.code}</p>
                  </div>
                </div>
              </TableCell>
              <TableCell className="py-3 text-muted-foreground">{item.product?.category?.name ?? "—"}</TableCell>
              <TableCell className="py-3">
                <UnitPill unit={item.product?.unit} />
              </TableCell>
              <TableCell className="py-3 text-right">
                <span className="font-semibold text-emerald-700 tabular-nums">+{formatQuantity(item.qty)}</span>
                {item.purchase_unit && item.purchase_quantity !== null && item.purchase_quantity !== undefined && (
                  <span className="block text-[11px] text-muted-foreground tabular-nums">
                    dari {formatQuantity(item.purchase_quantity)} {item.purchase_unit.abbreviation}
                  </span>
                )}
              </TableCell>
              <TableCell className="py-3 text-right tabular-nums">
                {item.unit_cost !== null && item.unit_cost !== undefined ? formatRupiah(item.unit_cost) : "—"}
                {item.purchase_unit && item.purchase_unit_cost !== null && item.purchase_unit_cost !== undefined && (
                  <span className="block text-[11px] text-muted-foreground">
                    {formatRupiah(item.purchase_unit_cost)} / {item.purchase_unit.abbreviation}
                  </span>
                )}
              </TableCell>
              <TableCell className="py-3 text-right font-semibold tabular-nums">{item.total_cost !== null && item.total_cost !== undefined ? formatRupiah(item.total_cost) : "—"}</TableCell>
              <TableCell className="py-3 pr-5 text-right text-foreground tabular-nums">
                {item.product ? formatQuantity(item.product.stock) : "—"}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <ul className="divide-y divide-border md:hidden">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-3.5">
            <ProductThumbnail src={item.product?.image_url ?? null} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.product?.name ?? "—"}</p>
              <p className="truncate text-xs text-muted-foreground">
                <span className="font-mono">{item.product?.code}</span>
                {item.product?.category && ` · ${item.product.category.name}`}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                +{formatQuantity(item.qty)} {item.product?.unit?.abbreviation}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">Stok {item.product ? formatQuantity(item.product.stock) : "—"}</p>
              {item.total_cost !== null && item.total_cost !== undefined && <p className="text-[11px] font-medium text-foreground tabular-nums">{formatRupiah(item.total_cost)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function UnitPill({ unit }: { unit: { abbreviation: string; name: string } | undefined }): ReactNode {
  if (!unit) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span title={unit.name} className="rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-xs text-stone-700 ring-1 ring-stone-200 ring-inset">
      {unit.abbreviation}
    </span>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat transaksi barang masuk">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-8 w-64 rounded-lg" />
        <Skeleton className="h-4 w-80 max-w-full rounded" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

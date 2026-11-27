import { useCallback } from "react"
import { CalendarClock, CircleAlert, Lock, PackageSearch, Plus, RefreshCw, Sigma, StickyNote, UserRound, type LucideIcon } from "lucide-react"
import { Link, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { StockOutPurposeBadge } from "@/features/stock-outs/components/stock-out-purpose-badge"
import { stockOutPurposeDefinition } from "@/features/stock-outs/config/stock-out-purposes"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { StockOut } from "@/types/inventory"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

export default function StockOutDetailPage() {
  const { stockOutId } = useParams()
  const { can } = useAuth()
  const listHref = useListReturnHref("/stock-outs")
  const id = Number(stockOutId)

  const loadStockOut = useCallback((signal: AbortSignal) => inventoryService.getStockOut(id, signal), [id])
  const { status, data: stockOut, error, reload } = useApiResource(loadStockOut)

  if (status === "loading") {
    return <DetailSkeleton />
  }

  if (status === "error" || !stockOut) {
    return (
      <div className="rounded-2xl border border-border bg-card">
        {error?.status === 404 ? (
          <EmptyState
            icon={PackageSearch}
            title="Transaksi tidak ditemukan"
            description="Transaksi barang keluar ini tidak ada."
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

  const transactionDate = formatTransactionDate(stockOut.transaction_date)
  const recordedAt = formatTransactionDate(stockOut.created_at)
  const purpose = stockOutPurposeDefinition(stockOut.purpose)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Barang Keluar"
        title={stockOut.transaction_number}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StockOutPurposeBadge purpose={stockOut.purpose} label={stockOut.purpose_label} />
            {transactionDate && <span>Keluar {transactionDate.full}</span>}
          </span>
        }
        actions={
          <>
            <BackToListButton href={listHref} />
            {can("stock_outs.create") && (
              <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Link to="/stock-outs/create">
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
        <SummaryTile icon={purpose.icon} label="Tujuan" value={stockOut.purpose_label} hint={purpose.description} />
        <SummaryTile icon={UserRound} label="Dicatat oleh" value={stockOut.created_by?.name ?? "—"} hint={stockOut.created_by?.username ? `@${stockOut.created_by.username}` : undefined} />
        <SummaryTile
          icon={Sigma}
          label="Total qty keluar"
          value={`−${formatQuantity(stockOut.total_qty ?? 0)}`}
          hint={`${stockOut.items_count ?? stockOut.items?.length ?? 0} jenis barang`}
          emphasize
        />
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="flex gap-3 rounded-2xl border border-border bg-card px-5 py-4">
          <StickyNote className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Catatan</p>
            <p className={cn("mt-1 text-sm whitespace-pre-line", stockOut.notes ? "text-foreground" : "text-muted-foreground italic")}>
              {stockOut.notes || "Tanpa catatan"}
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

      <ItemsCard stockOut={stockOut} />
    </div>
  )
}

function SummaryTile({ icon: Icon, label, value, hint, emphasize = false }: { icon: LucideIcon; label: string; value: string; hint?: string; emphasize?: boolean }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4", emphasize ? "border-red-200 bg-red-50/50" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", emphasize ? "text-red-500" : "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      <p className={cn("mt-1.5 truncate text-lg font-semibold tracking-tight text-foreground tabular-nums", emphasize && "text-red-700")} title={value}>
        {value}
      </p>
      {hint && (
        <p className="truncate text-xs text-muted-foreground" title={hint}>
          {hint}
        </p>
      )}
    </div>
  )
}

function ItemsCard({ stockOut }: { stockOut: StockOut }) {
  const items = stockOut.items ?? []

  return (
    <section aria-labelledby="stock-out-items-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
        <h2 id="stock-out-items-title" className="text-[15px] font-semibold text-foreground">
          Daftar barang
        </h2>
        <p className="text-xs text-muted-foreground">Stok sebelum dan sesudah dicatat saat transaksi ini disimpan.</p>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
              <TableHead className={cn(headClassName, "w-12 pl-5")}>No.</TableHead>
              <TableHead className={headClassName}>Barang</TableHead>
              <TableHead className={cn(headClassName, "w-36")}>Kategori</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Stok sebelum</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Qty keluar</TableHead>
              <TableHead className={cn(headClassName, "w-28 pr-5 text-right")}>Stok sesudah</TableHead>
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
                <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{formatQuantity(item.stock_before)}</TableCell>
                <TableCell className="py-3 text-right">
                  <span className="font-semibold text-red-600 tabular-nums">
                    −{formatQuantity(item.qty)} <span className="text-xs font-normal text-muted-foreground">{item.product?.unit?.abbreviation}</span>
                  </span>
                </TableCell>
                <TableCell className={cn("py-3 pr-5 text-right font-medium tabular-nums", item.stock_after === 0 ? "text-amber-700" : "text-foreground")}>
                  {formatQuantity(item.stock_after)}
                  {item.stock_after === 0 && <span className="block text-[11px] font-normal">Habis</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {items.map((item) => (
          <li key={item.id} className="flex items-center gap-3 px-4 py-3.5">
            <ProductThumbnail src={item.product?.image_url ?? null} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.product?.name ?? "—"}</p>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                Stok {formatQuantity(item.stock_before)} → {formatQuantity(item.stock_after)}
              </p>
            </div>
            <p className="shrink-0 text-sm font-semibold text-red-600 tabular-nums">
              −{formatQuantity(item.qty)} {item.product?.unit?.abbreviation}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat transaksi barang keluar">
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

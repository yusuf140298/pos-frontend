import { useCallback } from "react"
import { CalendarClock, CircleAlert, ClipboardPen, Lock, PackageSearch, Plus, RefreshCw, Sigma, StickyNote, UserRound, type LucideIcon } from "lucide-react"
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
import { AdjustmentTypeBadge } from "@/features/stock-adjustments/components/adjustment-type-badge"
import { adjustmentTypeDefinition } from "@/features/stock-adjustments/config/adjustment-types"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { StockAdjustment } from "@/types/inventory"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

export default function StockAdjustmentDetailPage() {
  const { stockAdjustmentId } = useParams()
  const { can } = useAuth()
  const listHref = useListReturnHref("/stock-adjustments")
  const id = Number(stockAdjustmentId)

  const load = useCallback((signal: AbortSignal) => inventoryService.getStockAdjustment(id, signal), [id])
  const { status, data: adjustment, error, reload } = useApiResource(load)

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat penyesuaian stok">
        <Skeleton className="h-16 w-80 max-w-full rounded-lg" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (status === "error" || !adjustment) {
    return (
      <div className="rounded-2xl border border-border bg-card">
        <EmptyState
          icon={error?.status === 404 ? PackageSearch : CircleAlert}
          title={error?.status === 404 ? "Penyesuaian tidak ditemukan" : "Penyesuaian tidak dapat dimuat"}
          description={error?.status === 404 ? "Transaksi penyesuaian stok ini tidak ada." : error?.message}
          action={
            error?.status === 404 ? (
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke daftar</Link>
              </Button>
            ) : (
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            )
          }
          className="py-20"
        />
      </div>
    )
  }

  const transactionDate = formatTransactionDate(adjustment.transaction_date)
  const recordedAt = formatTransactionDate(adjustment.created_at)
  const type = adjustmentTypeDefinition(adjustment.adjustment_type)
  const isIncrease = adjustment.adjustment_type === "INCREASE"

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Penyesuaian Stok"
        title={adjustment.transaction_number}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <AdjustmentTypeBadge type={adjustment.adjustment_type} label={adjustment.adjustment_type_label} />
            {transactionDate && <span>Dihitung {transactionDate.full}</span>}
          </span>
        }
        actions={
          <>
            <BackToListButton href={listHref} />
            {can("stock_adjustments.create") && (
              <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Link to="/stock-adjustments/create">
                  <Plus className="size-4" aria-hidden="true" />
                  Catat baru
                </Link>
              </Button>
            )}
          </>
        }
      />

      <section aria-label="Ringkasan penyesuaian" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryTile icon={CalendarClock} label="Tanggal hitung" value={transactionDate?.date ?? "—"} hint={transactionDate?.time} />
        <SummaryTile icon={ClipboardPen} label="Alasan" value={adjustment.reason} />
        <SummaryTile icon={UserRound} label="Dicatat oleh" value={adjustment.created_by?.name ?? "—"} hint={adjustment.created_by?.username ? `@${adjustment.created_by.username}` : undefined} />
        <SummaryTile
          icon={Sigma}
          label="Total selisih"
          value={`${type.sign}${formatQuantity(adjustment.total_adjustment_qty ?? 0)}`}
          hint={`${adjustment.items_count ?? adjustment.items?.length ?? 0} jenis barang`}
          tone={isIncrease ? "up" : "down"}
        />
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="flex gap-3 rounded-2xl border border-border bg-card px-5 py-4">
          <StickyNote className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Catatan</p>
            <p className={cn("mt-1 text-sm whitespace-pre-line", adjustment.notes ? "text-foreground" : "text-muted-foreground italic")}>
              {adjustment.notes || "Tanpa catatan"}
            </p>
          </div>
        </div>
        <div className="flex gap-3 rounded-2xl border border-border bg-stone-50 px-5 py-4 text-sm text-muted-foreground">
          <Lock className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
          <p>
            Penyesuaian ini permanen dan tidak dapat diubah atau dihapus agar riwayat stok tetap utuh.
            {recordedAt && <> Dicatat di sistem pada {recordedAt.full}.</>}
          </p>
        </div>
      </div>

      <ItemsCard adjustment={adjustment} />
    </div>
  )
}

function SummaryTile({ icon: Icon, label, value, hint, tone }: { icon: LucideIcon; label: string; value: string; hint?: string; tone?: "up" | "down" }) {
  return (
    <div
      className={cn(
        "rounded-2xl border bg-card p-4",
        tone === "up" ? "border-emerald-200 bg-emerald-50/50" : tone === "down" ? "border-red-200 bg-red-50/50" : "border-border",
      )}
    >
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", tone === "up" ? "text-emerald-600" : tone === "down" ? "text-red-500" : "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      <p
        className={cn(
          "mt-1.5 truncate text-lg font-semibold tracking-tight text-foreground tabular-nums",
          tone === "up" && "text-emerald-700",
          tone === "down" && "text-red-700",
        )}
        title={value}
      >
        {value}
      </p>
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ItemsCard({ adjustment }: { adjustment: StockAdjustment }) {
  const items = adjustment.items ?? []
  const sign = adjustmentTypeDefinition(adjustment.adjustment_type).sign
  const isIncrease = adjustment.adjustment_type === "INCREASE"

  return (
    <section aria-labelledby="adjustment-items-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-5 py-4">
        <h2 id="adjustment-items-title" className="text-[15px] font-semibold text-foreground">
          Hasil hitung
        </h2>
        <p className="text-xs text-muted-foreground">Stok sistem dicatat saat penyesuaian disimpan.</p>
      </div>

      <div className="hidden overflow-x-auto md:block">
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
              <TableHead className={cn(headClassName, "w-12 pl-5")}>No.</TableHead>
              <TableHead className={headClassName}>Barang</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Stok sistem</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Stok fisik</TableHead>
              <TableHead className={cn(headClassName, "w-28 text-right")}>Selisih</TableHead>
              <TableHead className={cn(headClassName, "w-56 pr-5")}>Catatan</TableHead>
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
                <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{formatQuantity(item.system_stock)}</TableCell>
                <TableCell className="py-3 text-right font-semibold text-foreground tabular-nums">
                  {formatQuantity(item.actual_stock)} <span className="text-xs font-normal text-muted-foreground">{item.product?.unit?.abbreviation}</span>
                </TableCell>
                <TableCell className={cn("py-3 text-right font-semibold tabular-nums", isIncrease ? "text-emerald-700" : "text-red-600")}>
                  {sign}
                  {formatQuantity(item.adjustment_qty)}
                </TableCell>
                <TableCell className="max-w-0 py-3 pr-5">
                  <p className={cn("truncate text-sm", item.notes ? "text-foreground" : "text-muted-foreground italic")} title={item.notes ?? undefined}>
                    {item.notes || "—"}
                  </p>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ul className="divide-y divide-border md:hidden">
        {items.map((item) => (
          <li key={item.id} className="flex items-start gap-3 px-4 py-3.5">
            <ProductThumbnail src={item.product?.image_url ?? null} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{item.product?.name ?? "—"}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                Sistem {formatQuantity(item.system_stock)} → fisik {formatQuantity(item.actual_stock)}
              </p>
              {item.notes && <p className="mt-0.5 truncate text-xs text-muted-foreground">{item.notes}</p>}
            </div>
            <p className={cn("shrink-0 text-sm font-semibold tabular-nums", isIncrease ? "text-emerald-700" : "text-red-600")}>
              {sign}
              {formatQuantity(item.adjustment_qty)}
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}

import { useCallback, useId } from "react"
import { ArrowRight, Boxes, CircleAlert, Layers, PackageX, RefreshCw, TriangleAlert, Wallet } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import { DecimalFilterInput } from "@/features/inventory-reports/components/report-toolbar"
import { reportTabs } from "@/features/inventory-reports/config/report-tabs"
import { describeReportError } from "@/features/inventory-reports/lib/report-params"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { inventoryReportService } from "@/services/inventory-report.service"
import type { InventorySummary } from "@/types/inventory-report"

interface SummaryPanelProps {
  /** low_stock_threshold from the URL (?threshold=), or null for the server default. */
  threshold: string | null
  onThresholdChange: (value: string | null) => void
  /** Link to another tab with its filters, e.g. the stock report of out-of-stock products. */
  tabHref: (tab: string, params?: Record<string, string>) => string
}

/** Current inventory position: value, product counts, and products that need restocking. */
export function SummaryPanel({ threshold, onThresholdChange, tabHref }: SummaryPanelProps) {
  const thresholdId = useId()
  const load = useCallback((signal: AbortSignal) => inventoryReportService.summary(threshold, signal), [threshold])
  const { status, data: summary, error, reload } = useApiResource(load)

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 sm:flex-row sm:items-end sm:justify-between sm:p-5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Posisi persediaan saat ini</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Dihitung dari stok terkini dan harga beli terkini setiap barang.</p>
        </div>
        <div className="flex flex-col gap-1.5 sm:w-56">
          <label htmlFor={thresholdId} className="text-xs font-medium text-muted-foreground">
            Batas stok menipis
          </label>
          <DecimalFilterInput
            key={threshold ?? ""}
            id={thresholdId}
            value={threshold}
            onCommit={onThresholdChange}
            placeholder={summary?.low_stock_threshold != null && threshold === null ? `Bawaan: ${formatQuantity(summary.low_stock_threshold)}` : "Contoh: 10"}
          />
          <p className="text-[11px] leading-snug text-muted-foreground">Barang aktif dengan stok di bawah angka ini dianggap menipis.</p>
        </div>
      </section>

      {status === "error" ? (
        <div className="rounded-2xl border border-border bg-card">
          <EmptyState
            icon={CircleAlert}
            title="Ringkasan tidak dapat dimuat"
            description={describeReportError(error)}
            action={
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            }
            className="py-16"
          />
        </div>
      ) : !summary ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Memuat ringkasan">
          <Skeleton className="h-36 rounded-2xl sm:col-span-2" />
          <Skeleton className="h-36 rounded-2xl" />
          <Skeleton className="h-36 rounded-2xl" />
          {Array.from({ length: 2 }, (_, index) => (
            <Skeleton key={index} className="h-32 rounded-2xl sm:col-span-1 xl:col-span-2" />
          ))}
        </div>
      ) : (
        <SummaryContent summary={summary} hasCustomThreshold={threshold !== null} tabHref={tabHref} />
      )}

      <section aria-labelledby="report-links-heading" className="space-y-3">
        <h2 id="report-links-heading" className="text-sm font-semibold text-foreground">
          Laporan rinci
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {reportTabs
            .filter((tab) => tab.value !== "summary")
            .map((tab) => {
              const Icon = tab.icon

              return (
                <Link
                  key={tab.value}
                  to={tabHref(tab.value)}
                  className="group flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 transition-colors outline-none hover:border-brand/40 hover:bg-brand-light/30 focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex items-center justify-between">
                    <span className="flex size-9 items-center justify-center rounded-xl bg-stone-100 text-stone-600 transition-colors group-hover:bg-brand-light group-hover:text-brand">
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <ArrowRight className="size-4 text-stone-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-foreground">{tab.label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{tab.description}</span>
                  </span>
                </Link>
              )
            })}
        </div>
      </section>
    </div>
  )
}

function SummaryContent({ summary, hasCustomThreshold, tabHref }: { summary: InventorySummary; hasCustomThreshold: boolean; tabHref: SummaryPanelProps["tabHref"] }) {
  const inactiveValue = Math.max(summary.inventory_value - summary.active_inventory_value, 0)
  const threshold = summary.low_stock_threshold
  const lowStockParams: Record<string, string> = { status: "LOW_STOCK", active: "1", ...(hasCustomThreshold && threshold !== null && { threshold: String(threshold) }) }

  return (
    <section aria-label="Ringkasan persediaan" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-brand/30 bg-brand-light/40 p-5 sm:col-span-2">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-medium text-brand-dark/80">
            <Wallet className="size-3.5" aria-hidden="true" />
            Nilai persediaan
          </p>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-brand-dark tabular-nums">{formatRupiah(summary.inventory_value)}</p>
          <p className="mt-1 text-xs text-muted-foreground">Stok saat ini × harga beli saat ini, semua barang.</p>
        </div>
        <dl className="grid grid-cols-2 gap-3 border-t border-brand/20 pt-3 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Barang aktif</dt>
            <dd className="truncate font-semibold text-foreground tabular-nums">{formatRupiah(summary.active_inventory_value)}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">Barang nonaktif</dt>
            <dd className="truncate font-semibold text-foreground tabular-nums">{formatRupiah(inactiveValue)}</dd>
          </div>
        </dl>
      </div>

      <StatCard icon={Layers} label="Jumlah barang" value={summary.total_products.toLocaleString("id-ID")} hint={`${summary.active_products.toLocaleString("id-ID")} aktif · ${summary.inactive_products.toLocaleString("id-ID")} nonaktif`} />
      <StatCard
        icon={Boxes}
        label="Total stok"
        value={formatQuantity(summary.total_stock_qty)}
        hint={`Barang aktif ${formatQuantity(summary.active_stock_qty)} · gabungan semua satuan`}
      />

      <AlertCard
        icon={PackageX}
        tone="danger"
        label="Stok habis"
        count={summary.out_of_stock_products}
        description="Barang aktif dengan stok 0 atau kurang."
        href={tabHref("stock", { status: "OUT_OF_STOCK", active: "1" })}
      />
      <AlertCard
        icon={TriangleAlert}
        tone="warning"
        label="Stok menipis"
        count={summary.low_stock_products}
        description={threshold === null ? "Isi batas stok menipis di atas untuk menghitung barang yang hampir habis." : `Barang aktif dengan stok di bawah ${formatQuantity(threshold)}.`}
        href={threshold === null ? null : tabHref("stock", lowStockParams)}
      />
    </section>
  )
}

function StatCard({ icon: Icon, label, value, hint }: { icon: typeof Layers; label: string; value: string; hint: string }) {
  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-card p-5">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 text-stone-400" aria-hidden="true" />
        {label}
      </p>
      <p className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</p>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  )
}

interface AlertCardProps {
  icon: typeof Layers
  tone: "danger" | "warning"
  label: string
  count: number | null
  description: string
  href: string | null
}

function AlertCard({ icon: Icon, tone, label, count, description, href }: AlertCardProps) {
  const hasItems = count !== null && count > 0

  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-2xl border p-5 sm:col-span-1 xl:col-span-2",
        hasItems ? (tone === "danger" ? "border-red-200 bg-red-50/60" : "border-amber-200 bg-amber-50/60") : "border-border bg-card",
      )}
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-xl",
          hasItems ? (tone === "danger" ? "bg-red-100 text-red-600" : "bg-amber-100 text-amber-700") : "bg-stone-100 text-stone-400",
        )}
      >
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className={cn("text-2xl font-semibold tracking-tight tabular-nums", hasItems ? (tone === "danger" ? "text-red-700" : "text-amber-800") : "text-foreground")}>
          {count === null ? "—" : count.toLocaleString("id-ID")} {count !== null && <span className="text-sm font-normal text-muted-foreground">barang</span>}
        </p>
        <p className="text-xs leading-snug text-muted-foreground">{description}</p>
      </div>
      {href && hasItems && (
        <Button asChild variant="outline" className="h-9 shrink-0 gap-1.5 rounded-lg bg-card px-3">
          <Link to={href}>
            Lihat
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </Button>
      )}
    </div>
  )
}

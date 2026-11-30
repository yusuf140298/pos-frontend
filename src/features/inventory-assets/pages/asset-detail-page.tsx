import { useCallback, useState, type ReactNode } from "react"
import { ArrowRight, Ban, History, Pencil, Trash2, Wrench } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteAssetDialog, DisposeDialog, MaintenanceDialog } from "@/features/inventory-assets/components/asset-dialogs"
import { AssetConditionBadge, AssetLoadError, AssetLoading, AssetStatusBadge } from "@/features/inventory-assets/components/asset-ui"
import { assetConditions, assetLogEvents } from "@/features/inventory-assets/lib/asset-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { inventoryAssetService } from "@/services/inventory-asset.service"
import type { AssetLog, InventoryAsset } from "@/types/asset"

type Dialog = "maintenance" | "dispose" | "delete" | null

const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })

/** One asset with its full history (oldest first) and the lifecycle actions. */
export default function AssetDetailPage() {
  const { assetId } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const id = Number(assetId)

  const load = useCallback((signal: AbortSignal) => inventoryAssetService.get(id, signal), [id])
  const { status, data: asset, error, reload, setData } = useApiResource(load)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [session, setSession] = useState(0)

  if (status === "loading") {
    return <AssetLoading />
  }

  if (status === "error" || !asset) {
    return <AssetLoadError error={error} onRetry={() => void reload().catch(() => undefined)} />
  }

  const isActive = asset.status === "ACTIVE"
  const isOnlyRegistered = (asset.logs ?? []).every((log) => log.event === "REGISTERED")
  const open = (next: Dialog) => {
    setSession((current) => current + 1)
    setDialog(next)
  }
  const done = (updated: InventoryAsset) => {
    setData(updated)
    setDialog(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Aset Inventaris"
        title={asset.product.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{asset.inventory_code}</span>
            {isActive ? <AssetConditionBadge condition={asset.condition} /> : <AssetStatusBadge status="DISPOSED" />}
            {asset.is_fixed_asset && <span className="rounded bg-violet-50 px-1.5 text-xs font-medium text-violet-700">Aset tetap</span>}
          </span>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <BackToListButton href="/inventory-assets" />
            {isActive && can("inventory_assets.update") && (
              <>
                <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
                  <Link to={`/inventory-assets/${asset.id}/edit`}>
                    <Pencil className="size-4" aria-hidden="true" />
                    Edit / pindahkan
                  </Link>
                </Button>
                <Button variant="outline" onClick={() => open("maintenance")} className="h-10 gap-2 rounded-xl px-4">
                  <Wrench className="size-4" aria-hidden="true" />
                  Catat perawatan
                </Button>
              </>
            )}
            {isActive && can("inventory_assets.dispose") && (
              <Button variant="outline" onClick={() => open("dispose")} className="h-10 gap-2 rounded-xl px-4 text-red-600 hover:bg-red-50 hover:text-red-700">
                <Ban className="size-4" aria-hidden="true" />
                Hapuskan
              </Button>
            )}
            {isOnlyRegistered && can("inventory_assets.delete") && (
              <Button variant="outline" onClick={() => open("delete")} className="h-10 gap-2 rounded-xl px-4 text-red-600 hover:bg-red-50 hover:text-red-700">
                <Trash2 className="size-4" aria-hidden="true" />
                Hapus
              </Button>
            )}
          </div>
        }
      />

      {!isActive && (
        <p className="rounded-2xl border border-stone-200 bg-stone-50 px-5 py-3 text-sm text-muted-foreground">
          Dihapuskan pada {formatCalendarDate(asset.disposed_at)}: {asset.disposal_reason}. Aset tidak bisa diubah lagi.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-[15px] font-semibold">Informasi aset</h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-3">
            <Fact label="Barang">
              {asset.product.name} <span className="font-mono text-xs text-muted-foreground">{asset.product.code}</span>
            </Fact>
            <Fact label="Kategori">{asset.product.category?.name ?? "—"}</Fact>
            <Fact label="Jumlah">
              {quantityFormatter.format(asset.quantity)} {asset.product.unit?.abbreviation}
            </Fact>
            <Fact label="Lokasi">{asset.location ?? "—"}</Fact>
            <Fact label="Kondisi">{assetConditions[asset.condition].label}</Fact>
            <Fact label="Status">{isActive ? "Aktif" : "Dihapuskan"}</Fact>
            <Fact label="Merek / model">{[asset.brand, asset.model].filter(Boolean).join(" · ") || "—"}</Fact>
            <Fact label="Nomor seri">{asset.serial_number ?? "—"}</Fact>
            <Fact label="Tanggal perolehan">{formatCalendarDate(asset.acquisition_date) ?? "—"}</Fact>
            <Fact label="Harga perolehan">{asset.acquisition_cost !== null ? formatRupiah(asset.acquisition_cost) : "Belum diisi"}</Fact>
            <Fact label="Pengeluaran pembelian">
              {asset.expense ? (
                <Link to="/finance/expenses" className="text-brand-dark hover:underline">
                  {asset.expense.expense_number ?? `#${asset.expense.id}`} · {formatRupiah(asset.expense.amount)}
                </Link>
              ) : (
                "Tidak dihubungkan"
              )}
            </Fact>
            <Fact label="Didaftarkan oleh">{asset.created_by?.name ?? "—"}</Fact>
            {asset.is_fixed_asset && (
              <>
                <Fact label="Umur manfaat">{asset.useful_life_months ? `${asset.useful_life_months} bulan` : "—"}</Fact>
                <Fact label="Nilai sisa">{asset.salvage_value !== null ? formatRupiah(asset.salvage_value) : "—"}</Fact>
              </>
            )}
          </dl>
          {asset.notes && <p className="mt-4 rounded-lg bg-stone-50 px-3 py-2 text-sm text-muted-foreground">{asset.notes}</p>}
          {asset.is_fixed_asset && <p className="mt-3 text-xs text-muted-foreground">Penyusutan belum dihitung sistem; umur manfaat dan nilai sisa disimpan untuk modul penyusutan.</p>}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            <History className="size-4 text-stone-400" aria-hidden="true" />
            Riwayat
          </h2>
          <ol className="mt-4 space-y-4 border-l border-border pl-4">
            {(asset.logs ?? []).map((log) => (
              <LogEntry key={log.id} log={log} />
            ))}
          </ol>
        </section>
      </div>

      {dialog === "maintenance" && <MaintenanceDialog key={session} asset={asset} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "dispose" && <DisposeDialog key={session} asset={asset} onClose={() => setDialog(null)} onDone={done} />}
      {dialog === "delete" && <DeleteAssetDialog key={session} asset={asset} onClose={() => setDialog(null)} onDone={() => navigate("/inventory-assets", { replace: true })} />}
    </div>
  )
}

function LogEntry({ log }: { log: AssetLog }) {
  return (
    <li className="relative">
      <span aria-hidden="true" className={cn("absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-2 ring-card", log.event === "DISPOSED" ? "bg-red-500" : log.event === "MAINTENANCE" ? "bg-amber-500" : "bg-brand")} />
      <p className="text-sm font-medium text-foreground">{assetLogEvents[log.event]}</p>
      <p className="text-xs text-muted-foreground">
        {formatCalendarDate(log.occurred_on)}
        {log.user && ` · ${log.user.name}`}
      </p>
      {log.event === "MOVED" && (
        <p className="mt-1 flex items-center gap-1.5 text-sm">
          {log.from_location ?? "—"} <ArrowRight className="size-3.5 text-stone-400" aria-hidden="true" /> {log.to_location ?? "—"}
        </p>
      )}
      {(log.event === "CONDITION_CHANGED" || (log.event === "MAINTENANCE" && log.to_condition)) && log.to_condition && (
        <p className="mt-1 flex items-center gap-1.5 text-sm">
          {log.from_condition ? assetConditions[log.from_condition].label : "—"} <ArrowRight className="size-3.5 text-stone-400" aria-hidden="true" /> {assetConditions[log.to_condition].label}
        </p>
      )}
      {log.cost !== null && <p className="mt-1 text-sm">Biaya {formatRupiah(log.cost)}</p>}
      {log.notes && <p className="mt-1 text-sm text-muted-foreground">{log.notes}</p>}
    </li>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium break-words text-foreground">{children}</dd>
    </div>
  )
}

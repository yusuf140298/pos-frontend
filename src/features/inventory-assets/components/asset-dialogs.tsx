import { useId, useState, type ReactNode } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog } from "@/features/finance/components/finance-ui"
import { assetConditions, describeAssetError, editableConditions } from "@/features/inventory-assets/lib/asset-labels"
import { formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { todayAsCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { inventoryAssetService } from "@/services/inventory-asset.service"
import type { AssetCondition, InventoryAsset } from "@/types/asset"

const KEEP_CONDITION = "keep"

interface DialogProps {
  asset: InventoryAsset
  onClose: () => void
  onDone: (asset: InventoryAsset) => void
}

function ActionDialog({ title, description, isBusy, error, confirmLabel, tone = "default", canConfirm, onConfirm, onClose, children }: {
  title: string
  description: ReactNode
  isBusy: boolean
  error: string | null
  confirmLabel: string
  tone?: "default" | "danger"
  canConfirm: boolean
  onConfirm: () => void
  onClose: () => void
  children: ReactNode
}) {
  return (
    <AlertDialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <AlertDialogContent className="sm:max-w-lg">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4">{children}</div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isBusy} className="h-10 rounded-xl px-4">
              Batal
            </Button>
          </AlertDialogCancel>
          <Button
            onClick={onConfirm}
            disabled={isBusy || !canConfirm}
            className={cn("h-10 gap-2 rounded-xl px-4 font-semibold", tone === "danger" ? "bg-red-600 text-white hover:bg-red-700" : "shadow-brand")}
          >
            {isBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

function Labelled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
    </div>
  )
}

/** Adds a MAINTENANCE log, optionally with a new condition. The cost is informative only. */
export function MaintenanceDialog({ asset, onClose, onDone }: DialogProps) {
  const today = todayAsCalendarDate()
  const ids = { date: useId(), notes: useId(), cost: useId(), condition: useId() }
  const [occurredOn, setOccurredOn] = useState(today)
  const [notes, setNotes] = useState("")
  const [cost, setCost] = useState("")
  const [condition, setCondition] = useState<string>(KEEP_CONDITION)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setIsBusy(true)
    setError(null)

    try {
      const updated = await inventoryAssetService.maintenance(asset.id, {
        occurred_on: occurredOn,
        notes: notes.trim(),
        cost: cost.trim() === "" ? null : rupiahInputToDecimal(cost),
        condition: condition === KEEP_CONDITION ? null : (condition as Exclude<AssetCondition, "DISPOSED">),
      })
      toast.success("Perawatan dicatat", { description: updated.inventory_code })
      onDone(updated)
    } catch (caught) {
      setError(describeAssetError(caught, "Perawatan gagal dicatat."))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <ActionDialog
      title={`Catat perawatan ${asset.inventory_code}`}
      description="Masuk ke riwayat aset. Biaya hanya informasi; catat pembayarannya sebagai pengeluaran agar masuk jurnal."
      isBusy={isBusy}
      error={error}
      confirmLabel="Simpan perawatan"
      canConfirm={notes.trim() !== ""}
      onConfirm={() => void submit()}
      onClose={onClose}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Labelled id={ids.date} label="Tanggal">
          <Input id={ids.date} type="date" max={today} min={asset.acquisition_date ?? undefined} value={occurredOn} onChange={(event) => setOccurredOn(event.target.value || today)} disabled={isBusy} className="h-10 rounded-xl" />
        </Labelled>
        <Labelled id={ids.cost} label="Biaya (opsional)">
          <Input id={ids.cost} inputMode="decimal" placeholder="Rp 0" value={cost} onChange={(event) => setCost(formatRupiahInput(event.target.value))} disabled={isBusy} className="h-10 rounded-xl text-right tabular-nums" />
        </Labelled>
      </div>
      <Labelled id={ids.notes} label="Pekerjaan *">
        <Textarea id={ids.notes} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} rows={2} placeholder="Contoh: ganti burner kiri" disabled={isBusy} className="resize-none rounded-xl" />
      </Labelled>
      <Labelled id={ids.condition} label="Kondisi setelah perawatan">
        <Select value={condition} onValueChange={setCondition} disabled={isBusy}>
          <SelectTrigger id={ids.condition} className="h-10 w-full rounded-xl">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={KEEP_CONDITION}>Tetap ({assetConditions[asset.condition].label})</SelectItem>
            {editableConditions.map((value) => (
              <SelectItem key={value} value={value}>
                {assetConditions[value].label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Labelled>
    </ActionDialog>
  )
}

/** Final write-off: afterwards the asset cannot be changed (409). */
export function DisposeDialog({ asset, onClose, onDone }: DialogProps) {
  const today = todayAsCalendarDate()
  const ids = { date: useId(), reason: useId(), notes: useId() }
  const [disposedAt, setDisposedAt] = useState(today)
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState("")
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setIsBusy(true)
    setError(null)

    try {
      const updated = await inventoryAssetService.dispose(asset.id, { disposed_at: disposedAt, reason: reason.trim(), notes: notes.trim() === "" ? null : notes.trim() })
      toast.success("Aset dihapuskan", { description: updated.inventory_code })
      onDone(updated)
    } catch (caught) {
      setError(describeAssetError(caught, "Aset gagal dihapuskan."))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <ActionDialog
      title={`Hapuskan aset ${asset.inventory_code}?`}
      description="Aset dikeluarkan dari daftar aktif dan tidak bisa diubah lagi. Riwayatnya tetap tersimpan. Tindakan ini tidak membuat jurnal."
      isBusy={isBusy}
      error={error}
      confirmLabel="Ya, hapuskan"
      tone="danger"
      canConfirm={reason.trim() !== ""}
      onConfirm={() => void submit()}
      onClose={onClose}
    >
      <Labelled id={ids.date} label="Tanggal penghapusan">
        <Input id={ids.date} type="date" max={today} min={asset.acquisition_date ?? undefined} value={disposedAt} onChange={(event) => setDisposedAt(event.target.value || today)} disabled={isBusy} className="h-10 rounded-xl" />
      </Labelled>
      <Labelled id={ids.reason} label="Alasan *">
        <Input id={ids.reason} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={255} placeholder="Contoh: bocor, tidak ekonomis diperbaiki" disabled={isBusy} className="h-10 rounded-xl" />
      </Labelled>
      <Labelled id={ids.notes} label="Catatan (opsional)">
        <Textarea id={ids.notes} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={1000} rows={2} disabled={isBusy} className="resize-none rounded-xl" />
      </Labelled>
    </ActionDialog>
  )
}

/** Only for a registration made by mistake (no history besides REGISTERED). */
export function DeleteAssetDialog({ asset, onClose, onDone }: { asset: InventoryAsset; onClose: () => void; onDone: () => void }) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Hapus pendaftaran ${asset.inventory_code}?`}
      description="Hanya untuk pendaftaran yang salah input. Aset yang sudah punya riwayat (dipindah, perawatan, dll.) tidak bisa dihapus; hapuskan (dispose) saja."
      confirmLabel="Ya, hapus"
      tone="danger"
      onConfirm={async () => {
        try {
          await inventoryAssetService.remove(asset.id)
          toast.success("Pendaftaran aset dihapus", { description: asset.inventory_code })
          onDone()

          return true
        } catch (caught) {
          toast.error("Aset gagal dihapus", { description: describeAssetError(caught, "Silakan coba lagi.") })

          return false
        }
      }}
    />
  )
}

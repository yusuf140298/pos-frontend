import { useState } from "react"
import { CircleAlert, Loader2, PowerOff, ReceiptText, Trash2 } from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { describeTableError, diningTableLabel } from "@/features/tables/lib/dining-table"
import { cn } from "@/lib/utils"
import { tableService } from "@/services/table.service"
import { isApiError } from "@/types/api"
import type { DiningTable } from "@/types/table"

interface DeleteDiningTableDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: DiningTable | null
  canDeactivate: boolean
  onDeleted: (table: DiningTable) => void
  onDeactivated: (table: DiningTable) => void
  onMissing: () => void
}

/**
 * Delete confirmation for a dining table. A refusal (409: the table is used by a session or
 * transaction) switches the dialog to explain it and offer to deactivate instead. Render it
 * with a new `key` each time it opens.
 */
export function DeleteDiningTableDialog({ open, onOpenChange, table, canDeactivate, onDeleted, onDeactivated, onMissing }: DeleteDiningTableDialogProps) {
  const [pendingAction, setPendingAction] = useState<"delete" | "deactivate" | null>(null)
  const [isInUse, setIsInUse] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!table) {
    return null
  }

  const label = diningTableLabel(table)
  const isBusy = pendingAction !== null
  const canOfferDeactivate = isInUse && canDeactivate && table.is_active

  const handleFailure = (error: unknown, fallback: string) => {
    if (isApiError(error) && error.status === 404) {
      toast.error("Meja tidak ditemukan", { id: "dining-table-delete", description: describeTableError(error, "") })
      onOpenChange(false)
      onMissing()
    } else if (isApiError(error) && error.status === 409) {
      setIsInUse(true)
    } else {
      setErrorMessage(describeTableError(error, fallback))
    }
  }

  const handleDelete = async () => {
    setPendingAction("delete")
    setErrorMessage(null)

    try {
      await tableService.remove(table.id)
      toast.success("Meja berhasil dihapus", { id: "dining-table-delete", description: label })
      onDeleted(table)
    } catch (error) {
      handleFailure(error, "Meja gagal dihapus. Silakan coba lagi.")
    } finally {
      setPendingAction(null)
    }
  }

  const handleDeactivate = async () => {
    setPendingAction("deactivate")
    setErrorMessage(null)

    try {
      const updated = await tableService.update(table.id, { is_active: false })
      toast.success("Meja dinonaktifkan", { id: "dining-table-delete", description: diningTableLabel(updated) })
      onDeactivated(updated)
    } catch (error) {
      handleFailure(error, "Meja gagal dinonaktifkan. Silakan coba lagi.")
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !isBusy && onOpenChange(nextOpen)}>
      <AlertDialogContent>
        <AlertDialogHeader className="flex-row items-start gap-3.5">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-colors",
              isInUse ? "bg-amber-50 text-amber-600 ring-amber-200" : "bg-red-50 text-red-600 ring-red-200",
            )}
          >
            {isInUse ? <ReceiptText className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{isInUse ? "Meja masih digunakan" : "Hapus meja?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse ? (
                <>
                  Meja <strong className="font-semibold text-foreground">{label}</strong> sudah tercatat di transaksi atau sesi, sehingga tidak dapat
                  dihapus. {table.is_active ? "Nonaktifkan meja agar tidak bisa dipilih lagi tanpa mengubah riwayatnya." : "Meja ini sudah nonaktif."}
                </>
              ) : (
                <>
                  Meja <strong className="font-semibold text-foreground">{label}</strong>
                  {table.area && ` di area ${table.area.name}`} akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.
                </>
              )}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        {errorMessage && (
          <p
            role="alert"
            className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isBusy} className="h-10 rounded-xl px-4">
              {isInUse && !canOfferDeactivate ? "Tutup" : "Batal"}
            </Button>
          </AlertDialogCancel>

          {isInUse ? (
            canOfferDeactivate && (
              <Button onClick={() => void handleDeactivate()} disabled={isBusy} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand disabled:shadow-none">
                {pendingAction === "deactivate" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <PowerOff className="size-4" aria-hidden="true" />}
                {pendingAction === "deactivate" ? "Menonaktifkan…" : "Nonaktifkan meja"}
              </Button>
            )
          ) : (
            <Button
              onClick={() => void handleDelete()}
              disabled={isBusy}
              className="h-10 gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-600/25"
            >
              {pendingAction === "delete" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              {pendingAction === "delete" ? "Menghapus…" : "Ya, hapus"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

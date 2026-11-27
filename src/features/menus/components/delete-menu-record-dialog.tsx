import { useState } from "react"
import { CircleAlert, Link2, Loader2, PowerOff, Trash2 } from "lucide-react"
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
import { countFromConflict, describeMenuError } from "@/features/menus/lib/menu-errors"
import { cn } from "@/lib/utils"
import { isApiError } from "@/types/api"

interface DeleteMenuRecordDialogProps<TRecord extends { id: number; name: string; is_active: boolean }> {
  open: boolean
  onOpenChange: (open: boolean) => void
  record: TRecord | null
  /** Lowercase noun, e.g. "kategori menu". */
  entity: string
  /** Noun counted in the 409 message ("menu") and shown to the user, or null when unknown. */
  usageNoun: string | null
  /** What to do instead when the record is in use. */
  inUseHint: string
  /** Extra sentence for a normal delete, e.g. "Semua pilihan di dalamnya ikut terhapus." */
  deleteNote?: string
  canDeactivate: boolean
  remove: (record: TRecord) => Promise<void>
  deactivate: (record: TRecord) => Promise<TRecord>
  onDeleted: (record: TRecord) => void
  onDeactivated: (record: TRecord) => void
  onMissing: () => void
}

/**
 * Delete confirmation for menu master data. The API does not report usage up front, so a
 * refusal (409) switches the dialog to explain it and offer to deactivate instead. Render it
 * with a new `key` each time it opens.
 */
export function DeleteMenuRecordDialog<TRecord extends { id: number; name: string; is_active: boolean }>({
  open,
  onOpenChange,
  record,
  entity,
  usageNoun,
  inUseHint,
  deleteNote,
  canDeactivate,
  remove,
  deactivate,
  onDeleted,
  onDeactivated,
  onMissing,
}: DeleteMenuRecordDialogProps<TRecord>) {
  const [pendingAction, setPendingAction] = useState<"delete" | "deactivate" | null>(null)
  const [conflict, setConflict] = useState<{ count: number | null } | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!record) {
    return null
  }

  const title = `${entity.charAt(0).toUpperCase()}${entity.slice(1)}`
  const isInUse = conflict !== null
  const isBusy = pendingAction !== null
  const canOfferDeactivate = isInUse && canDeactivate && record.is_active

  const handleFailure = (error: unknown, fallback: string) => {
    if (isApiError(error) && error.status === 404) {
      toast.error(`${title} tidak ditemukan`, { id: "menu-record-delete", description: describeMenuError(error, entity, "") })
      onOpenChange(false)
      onMissing()
    } else if (isApiError(error) && error.status === 409) {
      setConflict({ count: usageNoun ? countFromConflict(error, usageNoun) : null })
    } else {
      setErrorMessage(describeMenuError(error, entity, fallback))
    }
  }

  const handleDelete = async () => {
    setPendingAction("delete")
    setErrorMessage(null)

    try {
      await remove(record)
      toast.success(`${title} berhasil dihapus`, { id: "menu-record-delete", description: record.name })
      onDeleted(record)
    } catch (error) {
      handleFailure(error, `${title} gagal dihapus. Silakan coba lagi.`)
    } finally {
      setPendingAction(null)
    }
  }

  const handleDeactivate = async () => {
    setPendingAction("deactivate")
    setErrorMessage(null)

    try {
      const updated = await deactivate(record)
      toast.success(`${title} dinonaktifkan`, { id: "menu-record-delete", description: updated.name })
      onDeactivated(updated)
    } catch (error) {
      handleFailure(error, `${title} gagal dinonaktifkan. Silakan coba lagi.`)
    } finally {
      setPendingAction(null)
    }
  }

  const usageText = conflict?.count && usageNoun ? ` oleh ${conflict.count} ${usageNoun}` : ""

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
            {isInUse ? <Link2 className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{isInUse ? `${title} masih digunakan` : `Hapus ${entity}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse ? (
                <>
                  {title} <strong className="font-semibold text-foreground">{record.name}</strong> masih digunakan{usageText}, sehingga tidak dapat
                  dihapus. {record.is_active ? inUseHint : `${title} ini sudah nonaktif.`}
                </>
              ) : (
                <>
                  {title} <strong className="font-semibold text-foreground">{record.name}</strong> akan dihapus permanen.{deleteNote ? ` ${deleteNote}` : ""} Tindakan
                  ini tidak dapat dibatalkan.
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
                {pendingAction === "deactivate" ? "Menonaktifkan…" : `Nonaktifkan ${entity}`}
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

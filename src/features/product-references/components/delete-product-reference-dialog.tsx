import { useState } from "react"
import { CircleAlert, Loader2, Package, PowerOff, Trash2 } from "lucide-react"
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
import { capitalize, usageOf, type ProductReferenceConfig, type ProductReferencePayload, type ProductReferenceRecord } from "@/features/product-references/config"
import { describeReferenceError, usageCountFromConflict } from "@/features/product-references/lib/product-reference-errors"
import { cn } from "@/lib/utils"
import { isApiError } from "@/types/api"

interface DeleteProductReferenceDialogProps<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload> {
  config: ProductReferenceConfig<TRecord, TPayload>
  open: boolean
  onOpenChange: (open: boolean) => void
  record: TRecord | null
  canDeactivate: boolean
  onDeleted: (record: TRecord) => void
  onDeactivated: (record: TRecord) => void
  onMissing: () => void
}

/**
 * Delete confirmation for a reference record. The API does not report usage up front, so a
 * refusal (409, still used by products / tables) switches the dialog to explain it and offer to
 * deactivate instead. Render it with a new `key` each time it opens.
 */
export function DeleteProductReferenceDialog<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload>({
  config,
  open,
  onOpenChange,
  record,
  canDeactivate,
  onDeleted,
  onDeactivated,
  onMissing,
}: DeleteProductReferenceDialogProps<TRecord, TPayload>) {
  const { label, service } = config
  const usage = usageOf(config)
  const [pendingAction, setPendingAction] = useState<"delete" | "deactivate" | null>(null)
  const [conflict, setConflict] = useState<{ usageCount: number | null } | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!record) {
    return null
  }

  const isInUse = conflict !== null
  const isBusy = pendingAction !== null
  const canOfferDeactivate = isInUse && canDeactivate && record.is_active

  const handleFailure = (error: unknown, fallback: string) => {
    if (isApiError(error) && error.status === 404) {
      toast.error(`${capitalize(label)} tidak ditemukan`, { id: "product-reference-delete", description: describeReferenceError(error, label, "", usage.noun) })
      onOpenChange(false)
      onMissing()
    } else if (isApiError(error) && error.status === 409) {
      setConflict({ usageCount: usageCountFromConflict(error, usage.conflictCountPattern) })
    } else {
      setErrorMessage(describeReferenceError(error, label, fallback, usage.noun))
    }
  }

  const handleDelete = async () => {
    setPendingAction("delete")
    setErrorMessage(null)

    try {
      await service.remove(record.id)
      toast.success(`${capitalize(label)} berhasil dihapus`, { id: "product-reference-delete", description: record.name })
      onDeleted(record)
    } catch (error) {
      handleFailure(error, `${capitalize(label)} gagal dihapus. Silakan coba lagi.`)
    } finally {
      setPendingAction(null)
    }
  }

  const handleDeactivate = async () => {
    setPendingAction("deactivate")
    setErrorMessage(null)

    try {
      const updated = await service.update(record.id, { is_active: false } as Partial<TPayload>)
      toast.success(`${capitalize(label)} dinonaktifkan`, { id: "product-reference-delete", description: updated.name })
      onDeactivated(updated)
    } catch (error) {
      handleFailure(error, `${capitalize(label)} gagal dinonaktifkan. Silakan coba lagi.`)
    } finally {
      setPendingAction(null)
    }
  }

  const usageText = conflict?.usageCount ? `${conflict.usageCount} ${usage.noun}` : usage.noun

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
            {isInUse ? <Package className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{isInUse ? `${capitalize(label)} masih digunakan` : `Hapus ${label}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse ? (
                <>
                  {capitalize(label)} <strong className="font-semibold text-foreground">{record.name}</strong> masih dipakai oleh {usageText},
                  sehingga tidak dapat dihapus.{" "}
                  {record.is_active
                    ? `Nonaktifkan ${label} agar tidak bisa dipilih lagi tanpa mengubah data ${usage.noun}.`
                    : `${capitalize(label)} ini sudah nonaktif.`}
                </>
              ) : (
                <>
                  {capitalize(label)} <strong className="font-semibold text-foreground">{record.name}</strong> akan dihapus permanen. Tindakan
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
                {pendingAction === "deactivate" ? "Menonaktifkan…" : `Nonaktifkan ${label}`}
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

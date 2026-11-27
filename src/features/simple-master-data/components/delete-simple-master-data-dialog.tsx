import { useState } from "react"
import { CircleAlert, Loader2, PowerOff, Trash2, Users } from "lucide-react"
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
import { capitalize, type SimpleMasterDataConfig } from "@/features/simple-master-data/config"
import { describeRequestError } from "@/features/simple-master-data/lib/simple-master-data-errors"
import { cn } from "@/lib/utils"
import { isApiError } from "@/types/api"
import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

interface DeleteSimpleMasterDataDialogProps {
  config: SimpleMasterDataConfig
  open: boolean
  onOpenChange: (open: boolean) => void
  record: SimpleMasterDataRecord | null
  /** Whether the user may deactivate instead (the update permission). */
  canDeactivate: boolean
  onDeleted: (record: SimpleMasterDataRecord) => void
  onDeactivated: (record: SimpleMasterDataRecord) => void
  /** Called when the record no longer exists (404), so the list can refresh. */
  onMissing: () => void
}

/**
 * Delete confirmation. The backend refuses to delete a record that is still assigned to
 * employees (409), so in that case the dialog explains why and offers to deactivate it.
 * Render it with a new `key` each time it opens so no state carries over between records.
 */
export function DeleteSimpleMasterDataDialog({
  config,
  open,
  onOpenChange,
  record,
  canDeactivate,
  onDeleted,
  onDeactivated,
  onMissing,
}: DeleteSimpleMasterDataDialogProps) {
  const { label, service } = config
  const [pendingAction, setPendingAction] = useState<"delete" | "deactivate" | null>(null)
  const [isInUseOnServer, setIsInUseOnServer] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!record) {
    return null
  }

  const employeeCount = record.employees_count ?? 0
  const isInUse = employeeCount > 0 || isInUseOnServer
  const isBusy = pendingAction !== null
  const canOfferDeactivate = isInUse && canDeactivate && record.status === "active"

  const handleFailure = (error: unknown, fallback: string) => {
    if (isApiError(error) && error.status === 404) {
      toast.error(`${capitalize(label)} tidak ditemukan`, { id: "master-data-delete", description: describeRequestError(error, label, "") })
      onOpenChange(false)
      onMissing()

      return
    }

    if (isApiError(error) && error.status === 409) {
      setIsInUseOnServer(true)

      return
    }

    setErrorMessage(describeRequestError(error, label, fallback))
  }

  const handleDelete = async () => {
    setPendingAction("delete")
    setErrorMessage(null)

    try {
      await service.remove(record.id)
      toast.success(`${capitalize(label)} berhasil dihapus`, { id: "master-data-delete", description: record.name })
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
      const updated = await service.update(record.id, { status: "inactive" })
      toast.success(`${capitalize(label)} dinonaktifkan`, { id: "master-data-delete", description: updated.name })
      onDeactivated(updated)
    } catch (error) {
      handleFailure(error, `${capitalize(label)} gagal dinonaktifkan. Silakan coba lagi.`)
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
            {isInUse ? <Users className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{isInUse ? `${capitalize(label)} masih digunakan` : `Hapus ${label}?`}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse ? (
                <>
                  {capitalize(label)} <strong className="font-semibold text-foreground">{record.name}</strong> masih dipakai
                  {employeeCount > 0 ? ` oleh ${employeeCount} karyawan` : " oleh data karyawan"}, sehingga tidak dapat
                  dihapus.{" "}
                  {record.status === "active"
                    ? `Nonaktifkan ${label} agar tidak bisa dipilih lagi tanpa memengaruhi data karyawan.`
                    : `${capitalize(label)} ini sudah nonaktif dan tidak dapat dipilih untuk karyawan baru.`}
                </>
              ) : (
                <>
                  {capitalize(label)} <strong className="font-semibold text-foreground">{record.name}</strong> akan dihapus
                  permanen. Tindakan ini tidak dapat dibatalkan.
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
              <Button
                onClick={() => void handleDeactivate()}
                disabled={isBusy}
                className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand disabled:shadow-none"
              >
                {pendingAction === "deactivate" ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <PowerOff className="size-4" aria-hidden="true" />
                )}
                {pendingAction === "deactivate" ? "Menonaktifkan…" : `Nonaktifkan ${label}`}
              </Button>
            )
          ) : (
            <Button
              onClick={() => void handleDelete()}
              disabled={isBusy}
              className="h-10 gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-600/25"
            >
              {pendingAction === "delete" ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              {pendingAction === "delete" ? "Menghapus…" : "Ya, hapus"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

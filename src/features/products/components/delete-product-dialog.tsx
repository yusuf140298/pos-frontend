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
import { ProductThumbnail } from "@/features/products/components/products-table"
import { describeProductError } from "@/features/products/lib/product-errors"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { productService } from "@/services/product.service"
import { isApiError } from "@/types/api"
import type { Product } from "@/types/product"

interface DeleteProductDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  canDeactivate: boolean
  onDeleted: (product: Product) => void
  onDeactivated: (product: Product) => void
  onMissing: () => void
}

/**
 * Delete confirmation. A product referenced by other data (e.g. transactions) cannot be
 * deleted (409); the dialog then offers to deactivate it. Render it with a new `key` each time.
 */
export function DeleteProductDialog({ open, onOpenChange, product, canDeactivate, onDeleted, onDeactivated, onMissing }: DeleteProductDialogProps) {
  const [pendingAction, setPendingAction] = useState<"delete" | "deactivate" | null>(null)
  const [isInUse, setIsInUse] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!product) {
    return null
  }

  const isBusy = pendingAction !== null
  const canOfferDeactivate = isInUse && canDeactivate && product.is_active

  const handleFailure = (error: unknown, fallback: string) => {
    if (isApiError(error) && error.status === 404) {
      toast.error("Barang tidak ditemukan", { id: "product-delete", description: describeProductError(error, "") })
      onOpenChange(false)
      onMissing()
    } else if (isApiError(error) && error.status === 409) {
      setIsInUse(true)
    } else {
      setErrorMessage(describeProductError(error, fallback))
    }
  }

  const handleDelete = async () => {
    setPendingAction("delete")
    setErrorMessage(null)

    try {
      await productService.remove(product.id)
      toast.success("Barang berhasil dihapus", { id: "product-delete", description: product.name })
      onDeleted(product)
    } catch (error) {
      handleFailure(error, "Barang gagal dihapus. Silakan coba lagi.")
    } finally {
      setPendingAction(null)
    }
  }

  const handleDeactivate = async () => {
    setPendingAction("deactivate")
    setErrorMessage(null)

    try {
      const updated = await productService.update(product.id, { is_active: false })
      toast.success("Barang dinonaktifkan", { id: "product-delete", description: updated.name })
      onDeactivated(updated)
    } catch (error) {
      handleFailure(error, "Barang gagal dinonaktifkan. Silakan coba lagi.")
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
            <AlertDialogTitle>{isInUse ? "Barang sudah dipakai" : "Hapus barang?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse
                ? `Barang ini sudah tercatat di data lain (misalnya transaksi), sehingga tidak dapat dihapus agar riwayat tetap utuh. ${
                    product.is_active ? "Nonaktifkan agar tidak dipakai lagi untuk dijual atau diolah." : "Barang ini sudah nonaktif."
                  }`
                : "Barang dan gambarnya akan dihapus permanen. Tindakan ini tidak dapat dibatalkan."}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        <div className="flex items-center gap-3 rounded-xl border border-border bg-stone-50 p-3">
          <ProductThumbnail src={product.image_url} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{product.name}</p>
            <p className="truncate font-mono text-xs text-muted-foreground">{product.code}</p>
          </div>
          <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">{formatRupiah(product.price)}</p>
        </div>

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
                {pendingAction === "deactivate" ? "Menonaktifkan…" : "Nonaktifkan barang"}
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

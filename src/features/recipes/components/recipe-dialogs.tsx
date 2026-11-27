import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ConfirmDialog } from "@/features/finance/components/finance-ui"
import { describeRecipeError } from "@/features/recipes/lib/recipe-labels"
import { todayAsCalendarDate } from "@/lib/format"
import { recipeService } from "@/services/recipe.service"
import type { Recipe } from "@/types/recipe"

/** Unused versions are deleted; versions used by sales are archived by the server instead. */
export function DeleteRecipeDialog({ recipe, onClose, onDone }: { recipe: Recipe; onClose: () => void; onDone: (result: "deleted" | "archived") => void }) {
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title="Hapus resep?"
      description={`${recipe.recipe_code} (versi ${recipe.version}) akan dihapus. Bila resep ini sudah dipakai penjualan, server mengarsipkannya agar riwayat HPP tetap utuh.`}
      confirmLabel="Ya, hapus"
      tone="danger"
      onConfirm={async () => {
        try {
          const { result } = await recipeService.remove(recipe.id)
          toast.success(result === "archived" ? "Resep diarsipkan" : "Resep dihapus", {
            description: result === "archived" ? "Resep sudah dipakai penjualan, jadi disimpan sebagai arsip." : recipe.recipe_code,
          })
          onDone(result)

          return true
        } catch (error) {
          toast.error("Resep gagal dihapus", { description: describeRecipeError(error, "Silakan coba lagi.") })

          return false
        }
      }}
    />
  )
}

/**
 * Activation dates (business calendar): effective today or later, optional end date. The
 * server ends the previous active version the day before and keeps past sales unchanged.
 */
export function ActivateRecipeDialog({ recipe, onClose, onDone }: { recipe: Recipe; onClose: () => void; onDone: (recipe: Recipe) => void }) {
  const today = todayAsCalendarDate()
  const [effectiveDate, setEffectiveDate] = useState(today)
  const [expiredDate, setExpiredDate] = useState("")
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ids = { effective: useId(), expired: useId() }

  const submit = async () => {
    setIsBusy(true)
    setError(null)

    try {
      const activated = await recipeService.activate(recipe.id, effectiveDate, expiredDate === "" ? null : expiredDate)
      toast.success("Resep diaktifkan", { description: `${activated.recipe_code} berlaku mulai ${effectiveDate}.` })
      onDone(activated)
    } catch (caught) {
      setError(describeRecipeError(caught, "Resep gagal diaktifkan."))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={(open) => !open && !isBusy && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Aktifkan resep {recipe.recipe_code}?</AlertDialogTitle>
          <AlertDialogDescription>Mulai tanggal berlaku, HPP penjualan menu ini dihitung dengan resep ini. Versi aktif sebelumnya berakhir sehari sebelumnya; penjualan lama tidak berubah.</AlertDialogDescription>
        </AlertDialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor={ids.effective} className="text-sm font-medium">
              Tanggal berlaku
            </label>
            <Input id={ids.effective} type="date" min={today} value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value || today)} disabled={isBusy} className="h-10 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={ids.expired} className="text-sm font-medium">
              Berakhir <span className="font-normal text-muted-foreground">(opsional)</span>
            </label>
            <Input id={ids.expired} type="date" min={effectiveDate} value={expiredDate} onChange={(event) => setExpiredDate(event.target.value)} disabled={isBusy} className="h-10 rounded-xl" />
          </div>
        </div>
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
          <Button onClick={() => void submit()} disabled={isBusy} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
            {isBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            Aktifkan
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

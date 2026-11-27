import { Check, Loader2, Save, Undo2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface SettingsSaveButtonProps {
  hasChanges: boolean
  isSaving: boolean
  onDiscard: () => void
  className?: string
}

/**
 * Sticky footer with the unsaved-changes status, "Batalkan" and "Simpan Perubahan".
 * The save button submits the surrounding form.
 */
export function SettingsSaveButton({ hasChanges, isSaving, onDiscard, className }: SettingsSaveButtonProps) {
  return (
    <div
      className={cn(
        "sticky bottom-0 z-10 -mx-5 -mb-5 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:-mx-6 sm:-mb-6 @xl/store:flex-row @xl/store:items-center @xl/store:justify-between sm:px-6",
        className,
      )}
    >
      <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
        {hasChanges ? (
          <>
            <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
            Ada perubahan yang belum disimpan
          </>
        ) : (
          <>
            <Check className="size-4 text-emerald-600" aria-hidden="true" />
            Semua perubahan tersimpan
          </>
        )}
      </p>

      <div className="flex gap-2 @xl/store:shrink-0">
        <Button
          type="button"
          variant="outline"
          onClick={onDiscard}
          disabled={!hasChanges || isSaving}
          className="h-11 flex-1 gap-2 rounded-xl px-4 @xl/store:flex-none"
        >
          <Undo2 className="size-4" aria-hidden="true" />
          Batalkan
        </Button>
        <Button
          type="submit"
          disabled={!hasChanges || isSaving}
          className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/store:flex-none"
        >
          {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
          {isSaving ? "Menyimpan…" : "Simpan Perubahan"}
        </Button>
      </div>
    </div>
  )
}

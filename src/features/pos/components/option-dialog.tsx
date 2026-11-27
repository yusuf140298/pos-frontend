import { useState } from "react"
import { Check, Minus, Plus, ShoppingBag, UtensilsCrossed } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { MenuThumbnail } from "@/features/menus/components/menu-list-ui"
import { chosenInGroup, defaultSelection, groupError, linePreviewPrice, type OptionSelection } from "@/features/pos/lib/pos-catalog"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { CartItemInput, CatalogMenu, CatalogOptionGroup } from "@/types/pos"

/** pos.max_option_quantity */
const MAX_OPTION_QUANTITY = 10

export interface OptionDialogRequest {
  menu: CatalogMenu
  /** Editing an existing line: its id and current choices. */
  itemId?: number
  quantity?: number
  selection?: OptionSelection
  notes?: string | null
  /** Bundle helper text, e.g. "Paket Hemat 1 · menu 2 dari 3". */
  context?: string
}

interface OptionDialogProps {
  request: OptionDialogRequest | null
  onOpenChange: (open: boolean) => void
  onSubmit: (input: CartItemInput, itemId?: number) => void
}

/**
 * Choose add-ons / condiments, quantity and a note for one menu. Required groups must be
 * filled; single-choice groups behave like radio buttons. Render with a new `key` per request.
 */
export function OptionDialog({ request, onOpenChange, onSubmit }: OptionDialogProps) {
  const [quantity, setQuantity] = useState(request?.quantity ?? 1)
  const [selection, setSelection] = useState<OptionSelection>(request?.selection ?? (request ? defaultSelection(request.menu) : {}))
  const [notes, setNotes] = useState(request?.notes ?? "")
  const [showErrors, setShowErrors] = useState(false)

  if (!request) {
    return null
  }

  const { menu } = request
  const groups = menu.option_groups.filter((group) => group.options.length > 0)
  const errors = Object.fromEntries(groups.map((group) => [group.id, groupError(group, selection)]))
  const hasErrors = Object.values(errors).some(Boolean)
  const unitPrice = linePreviewPrice(menu, selection)

  const toggle = (group: CatalogOptionGroup, optionId: number) => {
    setSelection((current) => {
      const next = { ...current }

      if (next[optionId]) {
        delete next[optionId]

        return next
      }

      if (group.max_select === 1) {
        for (const option of group.options) {
          delete next[option.id]
        }
      } else if (group.max_select !== null && chosenInGroup(group, current) >= group.max_select) {
        return current
      }

      next[optionId] = 1

      return next
    })
  }

  const setOptionQuantity = (optionId: number, value: number) => setSelection((current) => ({ ...current, [optionId]: Math.min(Math.max(value, 1), MAX_OPTION_QUANTITY) }))

  const submit = () => {
    if (hasErrors) {
      setShowErrors(true)

      return
    }

    onSubmit(
      {
        menu_id: menu.id,
        quantity,
        options: Object.entries(selection).map(([id, optionQuantity]) => ({ menu_option_id: Number(id), quantity: optionQuantity })),
        notes: notes.trim() === "" ? null : notes.trim(),
      },
      request.itemId,
    )
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="flex-row items-center gap-4 border-b border-border p-5 text-left">
          <MenuThumbnail src={menu.image_url} icon={UtensilsCrossed} className="size-16 rounded-2xl" />
          <div className="min-w-0 flex-1 space-y-1">
            {request.context && <p className="text-xs font-semibold tracking-wide text-brand uppercase">{request.context}</p>}
            <DialogTitle className="text-xl">{menu.name}</DialogTitle>
            <DialogDescription>{menu.description ?? `${formatRupiah(menu.price)} per porsi`}</DialogDescription>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {groups.map((group) => {
            const error = errors[group.id]
            const isSingle = group.max_select === 1

            return (
              <section key={group.id} aria-labelledby={`group-${group.id}`} className="space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 id={`group-${group.id}`} className="text-base font-semibold text-foreground">
                    {group.name}
                  </h3>
                  <span className={cn("text-xs font-medium", group.is_required ? "text-red-600" : "text-muted-foreground")}>
                    {group.is_required ? "Wajib" : "Opsional"}
                    {group.max_select !== null && ` · ${isSingle ? "pilih 1" : `maks. ${group.max_select}`}`}
                  </span>
                </div>
                <div role={isSingle ? "radiogroup" : "group"} aria-label={group.name} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {group.options.map((option) => {
                    const optionQuantity = selection[option.id] ?? 0
                    const isChosen = optionQuantity > 0

                    return (
                      <div
                        key={option.id}
                        className={cn(
                          "flex min-h-14 items-center gap-3 rounded-xl border-2 px-3.5 py-2 transition-colors",
                          isChosen ? "border-brand bg-brand-light/60" : "border-border bg-card hover:border-stone-300",
                        )}
                      >
                        <button
                          type="button"
                          role={isSingle ? "radio" : "checkbox"}
                          aria-checked={isChosen}
                          onClick={() => toggle(group, option.id)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span
                            className={cn(
                              "flex size-6 shrink-0 items-center justify-center border-2 transition-colors",
                              isSingle ? "rounded-full" : "rounded-md",
                              isChosen ? "border-brand bg-brand text-white" : "border-stone-300 bg-card",
                            )}
                          >
                            {isChosen && <Check className="size-3.5" aria-hidden="true" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold text-foreground">{option.name}</span>
                            <span className="block text-xs text-muted-foreground">{option.additional_price > 0 ? `+${formatRupiah(option.additional_price)}` : "Gratis"}</span>
                          </span>
                        </button>
                        {isChosen && group.type === "ADD_ON" && !isSingle && (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button type="button" variant="outline" size="icon" aria-label={`Kurangi ${option.name}`} disabled={optionQuantity <= 1} onClick={() => setOptionQuantity(option.id, optionQuantity - 1)} className="size-7 rounded-md">
                              <Minus className="size-3" aria-hidden="true" />
                            </Button>
                            <span className="w-5 text-center text-sm font-semibold tabular-nums">{optionQuantity}</span>
                            <Button
                              type="button"
                              variant="outline"
                              size="icon"
                              aria-label={`Tambah ${option.name}`}
                              disabled={optionQuantity >= MAX_OPTION_QUANTITY}
                              onClick={() => setOptionQuantity(option.id, optionQuantity + 1)}
                              className="size-7 rounded-md"
                            >
                              <Plus className="size-3" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
                {showErrors && error && <p className="text-sm font-medium text-red-600">{error}</p>}
              </section>
            )
          })}

          <section className="space-y-2">
            <label htmlFor="pos-line-notes" className="text-base font-semibold text-foreground">
              Catatan
            </label>
            <Textarea
              id="pos-line-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={255}
              rows={2}
              placeholder="Mis. tidak pedas, tanpa bawang"
              className="resize-none rounded-xl"
            />
          </section>
        </div>

        <DialogFooter className="flex-row items-center justify-between gap-3 border-t border-border bg-stone-50 p-4 sm:justify-between">
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="icon" aria-label="Kurangi jumlah" disabled={quantity <= 1} onClick={() => setQuantity((value) => value - 1)} className="size-12 rounded-xl">
              <Minus className="size-5" aria-hidden="true" />
            </Button>
            <span className="w-10 text-center text-2xl font-bold tabular-nums" aria-live="polite" aria-label={`Jumlah ${quantity}`}>
              {quantity}
            </span>
            <Button type="button" variant="outline" size="icon" aria-label="Tambah jumlah" disabled={quantity >= 1000} onClick={() => setQuantity((value) => value + 1)} className="size-12 rounded-xl">
              <Plus className="size-5" aria-hidden="true" />
            </Button>
          </div>
          <Button type="button" onClick={submit} className="h-14 min-w-56 gap-2 rounded-xl px-5 text-base font-bold shadow-brand">
            <ShoppingBag className="size-5" aria-hidden="true" />
            {request.itemId ? "Simpan" : "Tambah"} · {formatRupiah(unitPrice * quantity)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

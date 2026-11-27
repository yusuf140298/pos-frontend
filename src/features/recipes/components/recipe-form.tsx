import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { Calculator, CircleAlert, Info, Loader2, Package, Save, Trash2, UtensilsCrossed, X } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { IngredientPicker } from "@/features/recipes/components/ingredient-picker"
import { MoneyOrMissing, RecipeCostSummary } from "@/features/recipes/components/recipe-ui"
import { describeRecipeError, parseDecimal, toDecimalInput, toDecimalString, translateRecipeMessage } from "@/features/recipes/lib/recipe-labels"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { formatRupiah } from "@/lib/currency"
import { todayAsCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { recipeService } from "@/services/recipe.service"
import { isApiError } from "@/types/api"
import type { Product } from "@/types/product"
import type { Recipe, RecipeCost, RecipeItemPayload } from "@/types/recipe"

const ESTIMATE_DEBOUNCE_MS = 600
const NO_UNIT = "none"
const inputClassName = "h-11 rounded-xl"

interface MenuChoice {
  id: number
  code: string
  name: string
  price: number
}

interface ItemDraft {
  key: string
  product: { id: number; code: string; name: string; stockUnitId: number | null; stockUnit: string | null }
  quantity: string
  unitId: number | null
  loss: string
  notes: string
}

interface RecipeDraft {
  menu: MenuChoice | null
  name: string
  description: string
  yieldQuantity: string
  yieldUnitId: number | null
  notes: string
  items: ItemDraft[]
}

type DraftErrors = Record<string, string>

let keySequence = 0
const nextKey = () => `item-${++keySequence}`

function draftFromRecipe(recipe: Recipe | null, menu: MenuChoice | null): RecipeDraft {
  if (!recipe) {
    return { menu, name: "", description: "", yieldQuantity: "1", yieldUnitId: null, notes: "", items: [] }
  }

  return {
    menu: recipe.menu ?? null,
    name: recipe.name,
    description: recipe.description ?? "",
    yieldQuantity: toDecimalInput(recipe.yield_quantity),
    yieldUnitId: recipe.yield_unit?.id ?? null,
    notes: recipe.notes ?? "",
    items: (recipe.items ?? []).map((item) => ({
      key: nextKey(),
      product: { id: item.product.id, code: item.product.code ?? "", name: item.product.name ?? `Barang #${item.product.id}`, stockUnitId: null, stockUnit: item.product.stock_unit ?? null },
      quantity: toDecimalInput(item.quantity),
      unitId: item.unit.id,
      loss: item.preparation_loss_percentage > 0 ? toDecimalInput(item.preparation_loss_percentage) : "",
      notes: item.notes ?? "",
    })),
  }
}

const signature = (draft: RecipeDraft) => JSON.stringify({ ...draft, items: draft.items.map(({ key: _key, ...item }) => item) })

function validate(draft: RecipeDraft, requireMenu: boolean): DraftErrors {
  const errors: DraftErrors = {}

  if (requireMenu && !draft.menu) {
    errors.menu_id = "Pilih menu yang dibuatkan resep."
  }

  const yieldValue = parseDecimal(draft.yieldQuantity, 4)

  if (yieldValue === null || yieldValue <= 0) {
    errors.yield_quantity = "Isi jumlah hasil lebih dari 0 (maks. 4 angka desimal)."
  }

  if (draft.items.length === 0) {
    errors.items = "Tambahkan minimal satu bahan baku."
  }

  draft.items.forEach((item, index) => {
    const quantity = parseDecimal(item.quantity, 4)

    if (quantity === null || quantity <= 0) {
      errors[`items.${index}.quantity`] = "Isi jumlah lebih dari 0."
    }

    if (item.loss.trim() !== "") {
      const loss = parseDecimal(item.loss, 2)

      if (loss === null || loss >= 100) {
        errors[`items.${index}.preparation_loss_percentage`] = "Susut 0–99,99%."
      }
    }
  })

  return errors
}

function itemsPayload(items: ItemDraft[]): RecipeItemPayload[] {
  return items.map((item) => ({
    product_id: item.product.id,
    quantity: toDecimalString(item.quantity),
    unit_id: item.unitId,
    preparation_loss_percentage: item.loss.trim() === "" ? null : toDecimalString(item.loss),
    notes: item.notes.trim() === "" ? null : item.notes.trim(),
  }))
}

/** Server errors keyed like the draft errors; "items.N.product_id" goes to the row too. */
function normalizeServerErrors(errors: Record<string, string[]>): DraftErrors {
  const result: DraftErrors = {}

  for (const [key, messages] of Object.entries(errors)) {
    const message = translateRecipeMessage(messages[0] ?? "")
    const rowField = /^items\.(\d+)\.(\w+)$/.exec(key)

    if (rowField) {
      const field = rowField[2] === "unit_id" || rowField[2] === "quantity" || rowField[2] === "preparation_loss_percentage" ? rowField[2] : "product_id"
      result[`items.${rowField[1]}.${field}`] = message
    } else {
      result[key] = message
    }
  }

  return result
}

interface RecipeFormProps {
  /** null to create a new version. */
  recipe: Recipe | null
  /** Pre-selected menu for a new recipe (e.g. from the menu cost page). */
  initialMenu?: MenuChoice | null
  cancelHref: string
  onSaved: (recipe: Recipe) => void
}

/**
 * Recipe header and ingredients. Saving creates (or updates) a DRAFT; activation is a separate
 * step with its own permission and date, offered here right after a new version is saved. The
 * estimate panel asks the backend (POST /recipes/calculate) and never computes costs itself.
 */
export function RecipeForm({ recipe, initialMenu = null, cancelHref, onSaved }: RecipeFormProps) {
  const { can } = useAuth()
  const canCalculate = can("inventory_recipes.calculate")
  const canActivate = can("inventory_recipes.activate")
  const { units } = useProductReferenceOptions()
  const mode = recipe ? "edit" : "create"

  const [draft, setDraft] = useState(() => draftFromRecipe(recipe, initialMenu))
  const [savedSignature, setSavedSignature] = useState(() => signature(draftFromRecipe(recipe, initialMenu)))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [activateNow, setActivateNow] = useState(false)
  const [effectiveDate, setEffectiveDate] = useState(todayAsCalendarDate)
  const formRef = useRef<HTMLFormElement>(null)

  const hasChanges = signature(draft) !== savedSignature
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)
  const ids = { name: useId(), description: useId(), yield: useId(), yieldUnit: useId(), notes: useId(), effective: useId() }
  const unitOptions = units.items.filter((unit) => unit.isActive)

  const update = (changes: Partial<RecipeDraft>) => {
    const next = { ...draft, ...changes }
    setDraft(next)

    if (hasTriedSubmit) {
      setErrors(validate(next, mode === "create"))
    }
  }

  const updateItem = (key: string, changes: Partial<ItemDraft>) => update({ items: draft.items.map((item) => (item.key === key ? { ...item, ...changes } : item)) })

  const addIngredient = (product: Product) =>
    update({
      items: [
        ...draft.items,
        {
          key: nextKey(),
          product: { id: product.id, code: product.code, name: product.name, stockUnitId: product.unit?.id ?? null, stockUnit: product.unit?.name ?? null },
          quantity: "",
          unitId: product.unit?.id ?? null,
          loss: "",
          notes: "",
        },
      ],
    })

  const estimate = useRecipeEstimate(canCalculate ? draft : null)

  const scrollToFirstError = () =>
    window.requestAnimationFrame(() => formRef.current?.querySelector("[data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }))

  const handleSubmit = async () => {
    setHasTriedSubmit(true)
    setSubmitError(null)

    const clientErrors = validate(draft, mode === "create")
    setErrors(clientErrors)

    if (Object.keys(clientErrors).length > 0) {
      scrollToFirstError()

      return
    }

    setIsSubmitting(true)

    const payload = {
      name: draft.name.trim() === "" ? null : draft.name.trim(),
      description: draft.description.trim() === "" ? null : draft.description.trim(),
      yield_quantity: toDecimalString(draft.yieldQuantity),
      yield_unit_id: draft.yieldUnitId,
      notes: draft.notes.trim() === "" ? null : draft.notes.trim(),
      items: itemsPayload(draft.items),
    }

    try {
      let saved = recipe ? await recipeService.update(recipe.id, payload) : await recipeService.create({ ...payload, menu_id: (draft.menu as MenuChoice).id })

      setSavedSignature(signature(draft))
      toast.success(mode === "create" ? "Resep disimpan sebagai draft" : "Perubahan resep disimpan", { id: "recipe-save", description: `${saved.recipe_code} · versi ${saved.version}` })

      if (mode === "create" && activateNow) {
        try {
          saved = await recipeService.activate(saved.id, effectiveDate, null)
          toast.success("Resep diaktifkan", { description: `Berlaku mulai ${effectiveDate}.` })
        } catch (error) {
          toast.error("Resep tersimpan, tetapi gagal diaktifkan", { description: describeRecipeError(error, "Aktifkan dari halaman detail resep.") })
        }
      }

      allowNextNavigation()
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        setErrors(normalizeServerErrors(error.errors))
        scrollToFirstError()
      }

      const message = describeRecipeError(error, "Resep gagal disimpan. Silakan coba lagi.")
      setSubmitError(message)
      toast.error("Resep gagal disimpan", { id: "recipe-save", description: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const usedProductIds = new Set(draft.items.map((item) => item.product.id))
  const errorCount = Object.keys(errors).length
  const estimateRow = (productId: number) => estimate.cost?.items.find((row) => row.product_id === productId)

  return (
    <>
      <form
        ref={formRef}
        noValidate
        aria-busy={isSubmitting}
        onSubmit={(event) => {
          event.preventDefault()
          void handleSubmit()
        }}
        className="@container/recipe min-w-0 rounded-2xl border border-border bg-card shadow-soft"
      >
        <div className="space-y-8 p-5 sm:p-6">
          {submitError && (
            <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {submitError}
            </p>
          )}

          <FormSection title="Menu" description={mode === "create" ? "Resep dibuat sebagai versi baru dari menu ini. Nomor versi dan kode resep dibuat otomatis." : "Menu resep tidak bisa diganti. Buat resep baru untuk menu lain."}>
            {draft.menu ? (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-stone-50 px-4 py-3">
                <UtensilsCrossed className="size-5 shrink-0 text-stone-400" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{draft.menu.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <span className="font-mono">{draft.menu.code}</span> · harga jual {formatRupiah(draft.menu.price)}
                  </p>
                </div>
                {mode === "create" && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => update({ menu: null })} disabled={isSubmitting} className="h-8 gap-1 rounded-lg">
                    <X className="size-3.5" aria-hidden="true" />
                    Ganti
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <MenuPicker label="Cari menu" onSelect={(menu) => update({ menu: { id: menu.id, code: menu.code, name: menu.name, price: menu.price } })} disabled={isSubmitting} />
                {errors.menu_id && <ErrorText message={errors.menu_id} />}
              </div>
            )}
          </FormSection>

          <FormSection title="Informasi resep" description="Nama kosong memakai nama menu. Jumlah hasil = berapa porsi dari takaran bahan di bawah.">
            <div className="grid grid-cols-1 gap-5 @xl/recipe:grid-cols-2">
              <Field id={ids.name} label="Nama resep" error={errors.name} className="@xl/recipe:col-span-2">
                <Input id={ids.name} value={draft.name} onChange={(event) => update({ name: event.target.value })} maxLength={150} placeholder={draft.menu?.name ?? "Contoh: Nasi Goreng Spesial"} disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field id={ids.yield} label="Jumlah hasil (yield)" required error={errors.yield_quantity} hint="Misalnya 1 untuk satu porsi, 10 bila takaran untuk 10 porsi.">
                <Input id={ids.yield} inputMode="decimal" value={draft.yieldQuantity} onChange={(event) => update({ yieldQuantity: event.target.value })} disabled={isSubmitting} className={cn(inputClassName, "tabular-nums")} />
              </Field>
              <Field id={ids.yieldUnit} label="Satuan hasil" error={errors.yield_unit_id}>
                <Select value={draft.yieldUnitId ? String(draft.yieldUnitId) : NO_UNIT} onValueChange={(value) => update({ yieldUnitId: value === NO_UNIT ? null : Number(value) })} disabled={isSubmitting || units.status !== "success"}>
                  <SelectTrigger id={ids.yieldUnit} className="h-11 w-full rounded-xl">
                    <SelectValue placeholder={units.status === "forbidden" ? "Tidak ada akses satuan" : "Pilih satuan"} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_UNIT}>Porsi (tanpa satuan)</SelectItem>
                    {unitOptions.map((unit) => (
                      <SelectItem key={unit.id} value={String(unit.id)}>
                        {unit.name} ({unit.shortName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={ids.description} label="Deskripsi" error={errors.description} className="@xl/recipe:col-span-2">
                <Textarea id={ids.description} value={draft.description} onChange={(event) => update({ description: event.target.value })} maxLength={2000} rows={2} placeholder="Cara penyajian singkat (opsional)" disabled={isSubmitting} className="min-h-20 resize-y rounded-xl" />
              </Field>
              <Field id={ids.notes} label="Catatan" error={errors.notes} className="@xl/recipe:col-span-2">
                <Textarea id={ids.notes} value={draft.notes} onChange={(event) => update({ notes: event.target.value })} maxLength={1000} rows={2} placeholder="Catatan internal (opsional)" disabled={isSubmitting} className="min-h-16 resize-y rounded-xl" />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Bahan baku" description="Takaran untuk jumlah hasil di atas. Susut persiapan menambah kebutuhan bahan (mis. kulit, tulang). Satuan harus bisa dikonversi ke satuan stok barang.">
            <div className="space-y-3">
              <IngredientPicker onSelect={addIngredient} excludedIds={usedProductIds} disabled={isSubmitting} />
              {errors.items && <ErrorText message={errors.items} />}

              {draft.items.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
                  <Package className="size-6 text-stone-300" aria-hidden="true" />
                  Belum ada bahan. Cari barang di atas untuk menambahkannya.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {draft.items.map((item, index) => {
                    const row = estimateRow(item.product.id)
                    const rowError = (field: string) => errors[`items.${index}.${field}`]

                    return (
                      <li key={item.key} className="rounded-xl border border-border p-3.5">
                        <div className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-foreground">{item.product.name}</p>
                            <p className="text-xs text-muted-foreground">
                              <span className="font-mono">{item.product.code}</span>
                              {item.product.stockUnit && ` · stok dalam ${item.product.stockUnit}`}
                            </p>
                          </div>
                          <div className="text-right text-sm">
                            <p className="text-xs text-muted-foreground">Estimasi / porsi</p>
                            <p className="font-semibold">{canCalculate ? row ? <MoneyOrMissing value={row.cost_per_portion} missingLabel="Belum ada harga" /> : "—" : "—"}</p>
                          </div>
                          <Button type="button" variant="ghost" size="icon" onClick={() => update({ items: draft.items.filter((other) => other.key !== item.key) })} disabled={isSubmitting} aria-label={`Hapus ${item.product.name}`} className="size-9 shrink-0 rounded-lg text-muted-foreground hover:bg-red-50 hover:text-red-600">
                            <Trash2 className="size-4" aria-hidden="true" />
                          </Button>
                        </div>
                        <div className="mt-3 grid grid-cols-2 gap-3 @2xl/recipe:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_minmax(0,1.4fr)]">
                          <div className="space-y-1">
                            <label htmlFor={`${item.key}-qty`} className="text-xs font-medium text-muted-foreground">
                              Jumlah <span className="text-red-600">*</span>
                            </label>
                            <Input id={`${item.key}-qty`} inputMode="decimal" value={item.quantity} onChange={(event) => updateItem(item.key, { quantity: event.target.value })} placeholder="0" aria-invalid={Boolean(rowError("quantity")) || undefined} disabled={isSubmitting} className="h-10 rounded-lg tabular-nums" />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`${item.key}-unit`} className="text-xs font-medium text-muted-foreground">
                              Satuan
                            </label>
                            <Select value={item.unitId ? String(item.unitId) : ""} onValueChange={(value) => updateItem(item.key, { unitId: Number(value) })} disabled={isSubmitting || units.status !== "success"}>
                              <SelectTrigger id={`${item.key}-unit`} aria-invalid={Boolean(rowError("unit_id")) || undefined} className="h-10 w-full rounded-lg">
                                <SelectValue placeholder={units.status === "forbidden" ? "Satuan stok" : "Pilih"} />
                              </SelectTrigger>
                              <SelectContent>
                                {unitOptions.map((unit) => (
                                  <SelectItem key={unit.id} value={String(unit.id)}>
                                    {unit.name} ({unit.shortName}){unit.id === item.product.stockUnitId ? " · satuan stok" : ""}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`${item.key}-loss`} className="text-xs font-medium text-muted-foreground">
                              Susut (%)
                            </label>
                            <Input id={`${item.key}-loss`} inputMode="decimal" value={item.loss} onChange={(event) => updateItem(item.key, { loss: event.target.value })} placeholder="0" aria-invalid={Boolean(rowError("preparation_loss_percentage")) || undefined} disabled={isSubmitting} className="h-10 rounded-lg tabular-nums" />
                          </div>
                          <div className="space-y-1">
                            <label htmlFor={`${item.key}-notes`} className="text-xs font-medium text-muted-foreground">
                              Catatan
                            </label>
                            <Input id={`${item.key}-notes`} value={item.notes} onChange={(event) => updateItem(item.key, { notes: event.target.value })} maxLength={255} placeholder="Opsional" disabled={isSubmitting} className="h-10 rounded-lg" />
                          </div>
                        </div>
                        {(["product_id", "quantity", "unit_id", "preparation_loss_percentage"] as const).map((field) => rowError(field) && <ErrorText key={field} message={rowError(field) as string} className="mt-2" />)}
                        {row && row.warnings.length > 0 && <p className="mt-2 text-xs text-amber-800">{row.warnings.map(translateRecipeMessage).join(" ")}</p>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
          </FormSection>

          <FormSection title="Estimasi HPP" description="Dihitung server dengan harga modal rata-rata saat ini. Hanya perkiraan, tidak menyimpan apa pun dan tidak mengubah stok.">
            {!canCalculate ? (
              <p className="rounded-xl bg-stone-50 px-4 py-3 text-sm text-muted-foreground">Akun Anda tidak memiliki izin simulasi HPP. Biaya resep bisa dilihat di detail setelah disimpan.</p>
            ) : estimate.status === "idle" ? (
              <p className="flex items-center gap-2 rounded-xl bg-stone-50 px-4 py-3 text-sm text-muted-foreground">
                <Calculator className="size-4" aria-hidden="true" />
                Pilih menu dan isi jumlah bahan untuk melihat estimasi.
              </p>
            ) : estimate.status === "error" ? (
              <p className="flex gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {estimate.error}
              </p>
            ) : (
              <div className={cn("transition-opacity", estimate.status === "loading" && "opacity-60")} aria-busy={estimate.status === "loading"}>
                {estimate.cost ? (
                  <RecipeCostSummary cost={estimate.cost} />
                ) : (
                  <p className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    Menghitung…
                  </p>
                )}
              </div>
            )}
          </FormSection>

          {mode === "create" && canActivate && (
            <FormSection title="Aktivasi" description="Resep baru tersimpan sebagai draft. Aktifkan sekarang agar dipakai untuk HPP penjualan mulai tanggal berlaku.">
              <div className="space-y-3 rounded-xl border border-border p-4">
                <label className="flex items-center justify-between gap-3 text-sm font-medium">
                  Aktifkan setelah disimpan
                  <Switch checked={activateNow} onCheckedChange={setActivateNow} disabled={isSubmitting} />
                </label>
                {activateNow && (
                  <Field id={ids.effective} label="Tanggal berlaku" hint="Paling cepat hari ini. Versi aktif sebelumnya berakhir sehari sebelumnya; penjualan lama tetap memakai resep lamanya.">
                    <Input id={ids.effective} type="date" min={todayAsCalendarDate()} value={effectiveDate} onChange={(event) => setEffectiveDate(event.target.value || todayAsCalendarDate())} disabled={isSubmitting} className={cn(inputClassName, "max-w-56")} />
                  </Field>
                )}
              </div>
            </FormSection>
          )}
        </div>

        <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/recipe:flex-row @xl/recipe:items-center @xl/recipe:justify-between">
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
            {errorCount > 0 ? (
              <>
                <CircleAlert className="size-4 text-red-600" aria-hidden="true" />
                <span className="text-red-700">Ada {errorCount} isian yang perlu diperbaiki</span>
              </>
            ) : hasChanges ? (
              <>
                <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
                Ada perubahan yang belum disimpan
              </>
            ) : (
              <>
                <Info className="size-4" aria-hidden="true" />
                {mode === "create" ? "Isi data lalu simpan." : "Belum ada perubahan."}
              </>
            )}
          </p>
          <div className="flex gap-2 @xl/recipe:shrink-0">
            <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/recipe:flex-none">
              <Link to={cancelHref}>Batal</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting || (mode === "edit" && !hasChanges)} className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/recipe:flex-none">
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {isSubmitting ? "Menyimpan…" : mode === "create" ? (activateNow ? "Simpan & aktifkan" : "Simpan draft") : "Simpan perubahan"}
            </Button>
          </div>
        </div>
      </form>

      <UnsavedChangesDialog blocker={blocker} />
    </>
  )
}

type EstimateState = { status: "idle" | "loading" | "success"; cost: RecipeCost | null; error: null } | { status: "error"; cost: null; error: string }

/**
 * Debounced POST /recipes/calculate for the current draft (one portion). Idle until the draft
 * has a menu and every ingredient has a valid quantity.
 */
function useRecipeEstimate(draft: RecipeDraft | null): EstimateState {
  const [state, setState] = useState<EstimateState & { key: string }>({ status: "idle", cost: null, error: null, key: "" })

  const isReady =
    draft !== null &&
    draft.menu !== null &&
    draft.items.length > 0 &&
    (parseDecimal(draft.yieldQuantity, 4) ?? 0) > 0 &&
    draft.items.every((item) => (parseDecimal(item.quantity, 4) ?? 0) > 0 && (item.loss.trim() === "" || (parseDecimal(item.loss, 2) ?? 100) < 100))

  const payload = isReady && draft?.menu ? { menu_id: draft.menu.id, quantity: "1", yield_quantity: toDecimalString(draft.yieldQuantity), items: itemsPayload(draft.items) } : null
  const key = payload ? JSON.stringify(payload) : ""

  useEffect(() => {
    if (key === "") {
      return
    }

    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      setState((current) => ({ ...current, status: "loading", error: null, key }) as EstimateState & { key: string })
      recipeService
        .calculate(JSON.parse(key), controller.signal)
        .then((cost) => setState({ status: "success", cost, error: null, key }))
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setState({ status: "error", cost: null, error: describeRecipeError(error, "Estimasi tidak dapat dihitung."), key })
          }
        })
    }, ESTIMATE_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [key])

  if (key === "") {
    return { status: "idle", cost: null, error: null }
  }

  // Keep the previous result visible (dimmed) while the next one is debounced or loading.
  if (state.key !== key && state.status !== "error") {
    return { status: "loading", cost: state.cost, error: null }
  }

  return state
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 @3xl/recipe:grid-cols-[220px_minmax(0,1fr)] @3xl/recipe:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function ErrorText({ message, className }: { message: string; className?: string }) {
  return (
    <p data-field-error className={cn("flex items-start gap-1.5 text-sm text-red-600", className)}>
      <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  )
}

function Field({ id, label, required = false, hint, error, className, children }: { id?: string; label: string; required?: boolean; hint?: string; error?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-2", className)}>
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {required && (
          <span className="text-red-600" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {error ? <ErrorText message={error} /> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

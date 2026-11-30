import { useCallback, useId, useRef, useState, type ReactNode } from "react"
import { Armchair, CircleAlert, Info, Loader2, Save, X } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { assetConditions, describeAssetError, editableConditions, translateAssetMessage } from "@/features/inventory-assets/lib/asset-labels"
import { IngredientPicker } from "@/features/recipes/components/ingredient-picker"
import { useApiResource } from "@/hooks/use-api-resource"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { decimalToRupiahInput, formatRupiah, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { todayAsCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import { inventoryAssetService } from "@/services/inventory-asset.service"
import { isApiError } from "@/types/api"
import type { AssetCondition, AssetPayload, InventoryAsset } from "@/types/asset"

const NO_EXPENSE = "none"
const NO_EXCLUDED = new Set<number>()
const inputClassName = "h-11 rounded-xl"

interface ItemChoice {
  id: number
  code: string
  name: string
  unit: string | null
}

interface AssetDraft {
  item: ItemChoice | null
  inventoryCode: string
  quantity: string
  acquisitionDate: string
  acquisitionCost: string
  serialNumber: string
  brand: string
  model: string
  location: string
  condition: Exclude<AssetCondition, "DISPOSED">
  isFixedAsset: boolean
  usefulLifeMonths: string
  salvageValue: string
  expenseId: number | null
  notes: string
  logNotes: string
}

type DraftErrors = Partial<Record<keyof AssetPayload | "item", string>>

const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })

function draftFrom(asset: InventoryAsset | null): AssetDraft {
  return {
    item: asset ? { id: asset.product.id, code: asset.product.code, name: asset.product.name, unit: asset.product.unit?.abbreviation ?? null } : null,
    inventoryCode: asset?.inventory_code ?? "",
    quantity: asset ? quantityFormatter.format(asset.quantity) : "1",
    acquisitionDate: asset?.acquisition_date ?? todayAsCalendarDate(),
    acquisitionCost: decimalToRupiahInput(asset?.acquisition_cost),
    serialNumber: asset?.serial_number ?? "",
    brand: asset?.brand ?? "",
    model: asset?.model ?? "",
    location: asset?.location ?? "",
    condition: asset && asset.condition !== "DISPOSED" ? asset.condition : "GOOD",
    isFixedAsset: asset?.is_fixed_asset ?? false,
    usefulLifeMonths: asset?.useful_life_months ? String(asset.useful_life_months) : "",
    salvageValue: decimalToRupiahInput(asset?.salvage_value),
    expenseId: asset?.expense?.id ?? null,
    notes: asset?.notes ?? "",
    logNotes: "",
  }
}

/** "1.250,5" → "1250.5"; null when not a positive decimal with ≤ 2 places. */
function parseQuantity(raw: string): string | null {
  const value = raw.trim().includes(",") ? raw.trim().replace(/\./g, "").replace(",", ".") : raw.trim()

  return /^\d+(\.\d{1,2})?$/.test(value) && Number(value) > 0 ? value : null
}

const optional = (value: string) => (value.trim() === "" ? null : value.trim())
const optionalMoney = (value: string) => (value.trim() === "" ? null : rupiahInputToDecimal(value))

function validate(draft: AssetDraft, mode: "create" | "edit"): DraftErrors {
  const errors: DraftErrors = {}

  if (mode === "create" && !draft.item) {
    errors.item = "Pilih barang inventaris."
  }

  if (parseQuantity(draft.quantity) === null) {
    errors.quantity = "Isi jumlah lebih dari 0 (maks. 2 desimal)."
  }

  if (draft.acquisitionDate > todayAsCalendarDate()) {
    errors.acquisition_date = "Tanggal perolehan tidak boleh di masa depan."
  }

  if (draft.inventoryCode.trim() !== "" && !/^[A-Za-z0-9][A-Za-z0-9./_-]*$/.test(draft.inventoryCode.trim())) {
    errors.inventory_code = "Kode hanya huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi."
  }

  if (draft.usefulLifeMonths.trim() !== "") {
    const months = Number(draft.usefulLifeMonths)

    if (!Number.isInteger(months) || months < 1 || months > 1200) {
      errors.useful_life_months = "Umur manfaat 1–1200 bulan."
    }
  }

  const cost = optionalMoney(draft.acquisitionCost)
  const salvage = optionalMoney(draft.salvageValue)

  if (salvage !== null && cost !== null && Number(salvage) > Number(cost)) {
    errors.salvage_value = "Nilai sisa tidak boleh melebihi harga perolehan."
  }

  return errors
}

function toPayload(draft: AssetDraft, mode: "create" | "edit"): AssetPayload {
  return {
    ...(mode === "create" && draft.item && { product_id: draft.item.id }),
    inventory_code: optional(draft.inventoryCode),
    quantity: parseQuantity(draft.quantity) ?? draft.quantity,
    acquisition_date: optional(draft.acquisitionDate),
    acquisition_cost: optionalMoney(draft.acquisitionCost),
    serial_number: optional(draft.serialNumber),
    brand: optional(draft.brand),
    model: optional(draft.model),
    location: optional(draft.location),
    condition: draft.condition,
    is_fixed_asset: draft.isFixedAsset,
    useful_life_months: draft.isFixedAsset && draft.usefulLifeMonths.trim() !== "" ? Number(draft.usefulLifeMonths) : null,
    salvage_value: draft.isFixedAsset ? optionalMoney(draft.salvageValue) : null,
    expense_id: draft.expenseId,
    notes: optional(draft.notes),
    ...(mode === "edit" && { log_notes: optional(draft.logNotes) }),
  }
}

const signature = (draft: AssetDraft) => JSON.stringify(draft)

interface AssetFormProps {
  asset: InventoryAsset | null
  cancelHref: string
  onSaved: (asset: InventoryAsset) => void
}

/**
 * Registers an INVENTORY_ASSET item as an asset, or edits a registration. Location and
 * condition changes are logged by the server; "Alasan perubahan" is written into that history.
 * The purchase itself is journalized by an ASSET_PURCHASE expense, which can be linked here.
 */
export function AssetForm({ asset, cancelHref, onSaved }: AssetFormProps) {
  const mode = asset ? "edit" : "create"
  const { can } = useAuth()
  const canSeeExpenses = can("financial_expenses.view")
  const [draft, setDraft] = useState(() => draftFrom(asset))
  const [savedSignature, setSavedSignature] = useState(() => signature(draftFrom(asset)))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const ids = { code: useId(), quantity: useId(), date: useId(), cost: useId(), serial: useId(), brand: useId(), model: useId(), location: useId(), condition: useId(), life: useId(), salvage: useId(), expense: useId(), notes: useId(), logNotes: useId() }

  const loadExpenses = useCallback(
    async (signal: AbortSignal) =>
      canSeeExpenses ? (await financeRecordsService.expenses.list({ status: "POSTED", transaction_type: "ASSET_PURCHASE", sort_by: "expense_date", sort_direction: "desc", page: 1, per_page: 100 }, signal)).items : [],
    [canSeeExpenses],
  )
  const expenses = useApiResource(loadExpenses)

  const hasChanges = signature(draft) !== savedSignature
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)

  const update = (changes: Partial<AssetDraft>) => {
    const next = { ...draft, ...changes }
    setDraft(next)

    if (hasTriedSubmit) {
      setErrors(validate(next, mode))
    }
  }

  const handleSubmit = async () => {
    setHasTriedSubmit(true)
    setSubmitError(null)
    const clientErrors = validate(draft, mode)
    setErrors(clientErrors)

    if (Object.keys(clientErrors).length > 0) {
      window.requestAnimationFrame(() => formRef.current?.querySelector("[data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }))

      return
    }

    setIsSubmitting(true)

    try {
      const payload = toPayload(draft, mode)
      const saved = asset ? await inventoryAssetService.update(asset.id, payload) : await inventoryAssetService.create(payload)
      setSavedSignature(signature(draft))
      toast.success(mode === "create" ? "Aset didaftarkan" : "Perubahan aset disimpan", { id: "asset-save", description: `${saved.inventory_code} · ${saved.product.name}` })
      allowNextNavigation()
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        const serverErrors: DraftErrors = {}

        for (const [key, messages] of Object.entries(error.errors)) {
          serverErrors[(key === "product_id" ? "item" : key) as keyof DraftErrors] = translateAssetMessage(messages[0] ?? "")
        }

        setErrors(serverErrors)
      }

      const message = describeAssetError(error, "Aset gagal disimpan. Silakan coba lagi.")
      setSubmitError(message)
      toast.error("Aset gagal disimpan", { id: "asset-save", description: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const errorCount = Object.keys(errors).length
  const expenseOptions = expenses.data ?? []
  const linkedExpense = asset?.expense && !expenseOptions.some((expense) => expense.id === asset.expense?.id) ? asset.expense : null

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
        className="@container/asset min-w-0 rounded-2xl border border-border bg-card shadow-soft"
      >
        <div className="space-y-8 p-5 sm:p-6">
          {submitError && (
            <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {submitError}
            </p>
          )}

          <FormSection title="Barang" description="Hanya barang berjenis Barang inventaris di Master Inventory. Satu pendaftaran bisa satu unit atau satu lot (mis. 10 kursi).">
            {draft.item ? (
              <div className="flex items-center gap-3 rounded-xl border border-border bg-stone-50 px-4 py-3">
                <Armchair className="size-5 shrink-0 text-stone-400" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{draft.item.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{draft.item.code}</p>
                </div>
                {mode === "create" && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => update({ item: null })} disabled={isSubmitting} className="h-8 gap-1 rounded-lg">
                    <X className="size-3.5" aria-hidden="true" />
                    Ganti
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <IngredientPicker
                  inventoryType="INVENTORY_ASSET"
                  excludedIds={NO_EXCLUDED}
                  placeholder="Cari barang inventaris, mis. kompor, kulkas…"
                  onSelect={(product) => update({ item: { id: product.id, code: product.code, name: product.name, unit: product.unit?.abbreviation ?? null } })}
                  disabled={isSubmitting}
                />
                {errors.item && <ErrorText message={errors.item} />}
              </div>
            )}
            {mode === "edit" && <p className="mt-2 text-xs text-muted-foreground">Barang tidak bisa diganti. Daftarkan aset baru untuk barang lain.</p>}
          </FormSection>

          <FormSection title="Identitas & perolehan" description="Kode inventaris dibuat otomatis (kode barang-001, -002, …) bila dikosongkan. Harga perolehan adalah total pendaftaran ini.">
            <div className="grid grid-cols-1 gap-5 @xl/asset:grid-cols-2">
              <Field id={ids.code} label="Kode inventaris" error={errors.inventory_code} hint={mode === "create" ? "Kosongkan untuk dibuat otomatis." : undefined}>
                <Input id={ids.code} value={draft.inventoryCode} onChange={(event) => update({ inventoryCode: event.target.value })} maxLength={50} placeholder="Otomatis" autoComplete="off" spellCheck={false} disabled={isSubmitting} className={cn(inputClassName, "font-mono")} />
              </Field>
              <Field id={ids.quantity} label="Jumlah" required error={errors.quantity}>
                <div className="relative">
                  <Input id={ids.quantity} inputMode="decimal" value={draft.quantity} onChange={(event) => update({ quantity: event.target.value })} disabled={isSubmitting} className={cn(inputClassName, "pr-14 tabular-nums")} />
                  {draft.item?.unit && <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground">{draft.item.unit}</span>}
                </div>
              </Field>
              <Field id={ids.date} label="Tanggal perolehan" error={errors.acquisition_date}>
                <Input id={ids.date} type="date" max={todayAsCalendarDate()} value={draft.acquisitionDate} onChange={(event) => update({ acquisitionDate: event.target.value })} disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field id={ids.cost} label="Harga perolehan" error={errors.acquisition_cost} hint="Total untuk seluruh jumlah di atas.">
                <MoneyInput id={ids.cost} value={draft.acquisitionCost} onChange={(value) => update({ acquisitionCost: value })} disabled={isSubmitting} />
              </Field>
              <Field id={ids.expense} label="Pengeluaran pembelian" error={errors.expense_id} hint={canSeeExpenses ? "Pengeluaran berjenis pembelian aset yang sudah diposting. Total aset yang terhubung tidak boleh melebihi nominalnya." : "Akun Anda tidak dapat melihat pengeluaran."} className="@xl/asset:col-span-2">
                <Select value={draft.expenseId ? String(draft.expenseId) : NO_EXPENSE} onValueChange={(value) => update({ expenseId: value === NO_EXPENSE ? null : Number(value) })} disabled={isSubmitting || !canSeeExpenses}>
                  <SelectTrigger id={ids.expense} className="h-11 w-full rounded-xl">
                    <SelectValue placeholder="Tidak dihubungkan" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_EXPENSE}>Tidak dihubungkan</SelectItem>
                    {linkedExpense && (
                      <SelectItem value={String(linkedExpense.id)}>
                        {linkedExpense.expense_number ?? `#${linkedExpense.id}`} · {formatRupiah(linkedExpense.amount)}
                      </SelectItem>
                    )}
                    {expenseOptions.map((expense) => (
                      <SelectItem key={expense.id} value={String(expense.id)}>
                        {expense.expense_number ?? `#${expense.id}`} · {expense.description} · {formatRupiah(expense.amount)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </FormSection>

          <FormSection title="Detail & lokasi" description="Perubahan lokasi dan kondisi dicatat di riwayat aset.">
            <div className="grid grid-cols-1 gap-5 @xl/asset:grid-cols-2">
              <Field id={ids.location} label="Lokasi" error={errors.location}>
                <Input id={ids.location} value={draft.location} onChange={(event) => update({ location: event.target.value })} maxLength={150} placeholder="Contoh: Dapur, Bar, Gudang" disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field id={ids.condition} label="Kondisi" error={errors.condition}>
                <Select value={draft.condition} onValueChange={(value) => update({ condition: value as AssetDraft["condition"] })} disabled={isSubmitting}>
                  <SelectTrigger id={ids.condition} className="h-11 w-full rounded-xl">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {editableConditions.map((condition) => (
                      <SelectItem key={condition} value={condition}>
                        {assetConditions[condition].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field id={ids.brand} label="Merek" error={errors.brand}>
                <Input id={ids.brand} value={draft.brand} onChange={(event) => update({ brand: event.target.value })} maxLength={100} placeholder="Opsional" disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field id={ids.model} label="Model / tipe" error={errors.model}>
                <Input id={ids.model} value={draft.model} onChange={(event) => update({ model: event.target.value })} maxLength={100} placeholder="Opsional" disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field id={ids.serial} label="Nomor seri" error={errors.serial_number} className="@xl/asset:col-span-2">
                <Input id={ids.serial} value={draft.serialNumber} onChange={(event) => update({ serialNumber: event.target.value })} maxLength={100} placeholder="Opsional" disabled={isSubmitting} className={cn(inputClassName, "font-mono")} />
              </Field>
            </div>
          </FormSection>

          <FormSection title="Aset tetap" description="Untuk aset bernilai besar yang nanti disusutkan. Penyusutan belum dihitung sistem; data ini disimpan untuk modul penyusutan.">
            <div className="space-y-4 rounded-xl border border-border p-4">
              <label className="flex items-center justify-between gap-3 text-sm font-medium">
                Catat sebagai aset tetap
                <Switch checked={draft.isFixedAsset} onCheckedChange={(checked) => update({ isFixedAsset: checked })} disabled={isSubmitting} className="data-checked:bg-brand" />
              </label>
              {draft.isFixedAsset && (
                <div className="grid grid-cols-1 gap-4 @xl/asset:grid-cols-2">
                  <Field id={ids.life} label="Umur manfaat (bulan)" error={errors.useful_life_months}>
                    <Input id={ids.life} inputMode="numeric" value={draft.usefulLifeMonths} onChange={(event) => update({ usefulLifeMonths: event.target.value.replace(/\D/g, "") })} placeholder="Contoh: 60" disabled={isSubmitting} className={inputClassName} />
                  </Field>
                  <Field id={ids.salvage} label="Nilai sisa" error={errors.salvage_value}>
                    <MoneyInput id={ids.salvage} value={draft.salvageValue} onChange={(value) => update({ salvageValue: value })} disabled={isSubmitting} />
                  </Field>
                </div>
              )}
            </div>
          </FormSection>

          <FormSection title="Catatan" description={mode === "edit" ? "Alasan perubahan ditulis di riwayat aset bersama perubahan lokasi atau kondisi." : "Catatan internal (opsional)."}>
            <div className="space-y-4">
              <Field id={ids.notes} label="Catatan aset" error={errors.notes}>
                <Textarea id={ids.notes} value={draft.notes} onChange={(event) => update({ notes: event.target.value })} maxLength={2000} rows={2} disabled={isSubmitting} className="min-h-20 resize-y rounded-xl" />
              </Field>
              {mode === "edit" && (
                <Field id={ids.logNotes} label="Alasan perubahan" error={errors.log_notes}>
                  <Input id={ids.logNotes} value={draft.logNotes} onChange={(event) => update({ logNotes: event.target.value })} maxLength={1000} placeholder="Contoh: dipindah karena renovasi dapur" disabled={isSubmitting} className={inputClassName} />
                </Field>
              )}
            </div>
          </FormSection>
        </div>

        <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/asset:flex-row @xl/asset:items-center @xl/asset:justify-between">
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
          <div className="flex gap-2 @xl/asset:shrink-0">
            <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/asset:flex-none">
              <Link to={cancelHref}>Batal</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting || (mode === "edit" && !hasChanges)} className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/asset:flex-none">
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {isSubmitting ? "Menyimpan…" : mode === "create" ? "Daftarkan aset" : "Simpan perubahan"}
            </Button>
          </div>
        </div>
      </form>

      <UnsavedChangesDialog blocker={blocker} />
    </>
  )
}

function MoneyInput({ id, value, onChange, disabled }: { id: string; value: string; onChange: (value: string) => void; disabled: boolean }) {
  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground">
        Rp
      </span>
      <Input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={(event) => onChange(formatRupiahInput(event.target.value))} disabled={disabled} className={cn(inputClassName, "pl-10 text-right font-medium tabular-nums")} />
    </div>
  )
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 @3xl/asset:grid-cols-[220px_minmax(0,1fr)] @3xl/asset:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

function ErrorText({ message }: { message: string }) {
  return (
    <p data-field-error className="flex items-start gap-1.5 text-sm text-red-600">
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

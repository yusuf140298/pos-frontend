import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from "react"
import { CalendarClock, CircleAlert, Info, Loader2, Minus, Plus, Save, Trash2, UtensilsCrossed, X } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { MenuThumbnail } from "@/features/menus/components/menu-list-ui"
import { useMenuCategoryOptions } from "@/features/menus/hooks/use-menu-options"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { conditionTypeDefinition, conditionTypes, promotionTypes, usesDiscountValue, weekdays } from "@/features/promotions/config/promotion-types"
import { describePromotionError, translatePromotionError } from "@/features/promotions/lib/promotion-errors"
import {
  draftSignature,
  emptyDraft,
  newKey,
  toDraft,
  toPayload,
  validateDraft,
  type ConditionDraft,
  type DraftErrors,
  type ItemDraft,
  type MenuRef,
  type PromotionDraft,
  type ScheduleDraft,
} from "@/features/promotions/lib/promotion-draft"
import { useApiResource } from "@/hooks/use-api-resource"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { formatRupiah, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuService } from "@/services/menu.service"
import { promotionService } from "@/services/promotion.service"
import { isApiError } from "@/types/api"
import type { Menu } from "@/types/menu"
import type { Promotion } from "@/types/promotion"

const inputClassName = "h-11 rounded-xl"

/** The engine needs a customer for per-customer limits, and the POS does not record customers yet. */
const PER_CUSTOMER_REMOVED_NOTE = (limit: number) =>
  `Promosi ini masih menyimpan kuota ${limit}× per pelanggan, sehingga tidak pernah berlaku di kasir (kasir belum mencatat pelanggan). Kuota ini dihapus saat Anda menyimpan.`

function toMenuRef(menu: Menu): MenuRef {
  return { id: menu.id, code: menu.code, name: menu.name, price: menu.price, is_active: menu.is_active, is_available: menu.is_available }
}

/** Server error keys → the form's keys (list rows are reported on their section). */
function normalizeServerErrors(errors: Record<string, string[]>): DraftErrors {
  const result: DraftErrors = {}

  for (const [key, messages] of Object.entries(errors)) {
    const message = translatePromotionError(messages[0] ?? "")
    const target = key.startsWith("items")
      ? "items"
      : /^conditions\.\d+/.test(key)
        ? `${key.split(".").slice(0, 2).join(".")}.value`
        : /^schedules\.\d+/.test(key)
          ? `${key.split(".").slice(0, 2).join(".")}.end_time`
          : key

    result[target] ??= message
  }

  return result
}

interface PromotionFormProps {
  /** The promotion to edit (with items, conditions, schedules), or null to create one. */
  promotion: Promotion | null
  cancelHref: string
  onSaved: (promotion: Promotion) => void
}

/**
 * Create / edit form for a promotion. The settings shown depend on the type; lists (menus,
 * conditions, schedules) replace the stored ones on save. Leaving with unsaved changes asks first.
 */
export function PromotionForm({ promotion, cancelHref, onSaved }: PromotionFormProps) {
  const mode = promotion ? "edit" : "create"
  const initialDraft = useMemo(() => (promotion ? toDraft(promotion) : emptyDraft()), [promotion])
  /**
   * Per-customer limits need a customer on the sale, and the POS does not record customers yet,
   * so a stored limit would block the promotion forever. The draft starts without it (and the
   * saved signature keeps it), so opening such a promotion shows a pending change that removes it.
   */
  const storedPerCustomerLimit = promotion?.usage_limit_per_customer ?? null
  /** "Pakai kode" shows the code input; "Otomatis" (no code) applies without one. */
  const [usesCode, setUsesCode] = useState(() => initialDraft.code !== "")
  const [draft, setDraft] = useState<PromotionDraft>(() => ({ ...initialDraft, usageLimitPerCustomer: "" }))
  const [savedSignature, setSavedSignature] = useState(() => draftSignature(initialDraft))
  const [errors, setErrors] = useState<DraftErrors>({})
  const [hasTriedSubmit, setHasTriedSubmit] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const hasChanges = draftSignature(draft) !== savedSignature
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)
  const ids = { name: useId(), code: useId(), description: useId(), start: useId(), end: useId() }

  const update = (changes: Partial<PromotionDraft>) => {
    const next = { ...draft, ...changes }
    setDraft(next)

    // After the first save attempt, errors follow the input live.
    if (hasTriedSubmit) {
      setErrors(validateDraft(next))
    }
  }

  const scrollToFirstError = () =>
    window.requestAnimationFrame(() => formRef.current?.querySelector("[data-field-error]")?.scrollIntoView({ behavior: "smooth", block: "center" }))

  const handleSubmit = async () => {
    setHasTriedSubmit(true)
    setSubmitError(null)

    const clientErrors = validateDraft(draft)

    if (usesCode && draft.code.trim() === "") {
      clientErrors.code = "Isi kode promo, atau pilih Otomatis."
    }

    setErrors(clientErrors)

    if (Object.keys(clientErrors).length > 0) {
      scrollToFirstError()

      return
    }

    setIsSubmitting(true)

    try {
      const payload = toPayload(draft)
      const saved = promotion ? await promotionService.update(promotion.id, payload) : await promotionService.create(payload)

      setSavedSignature(draftSignature(draft))
      toast.success(mode === "create" ? "Promosi berhasil ditambahkan" : "Perubahan promosi disimpan", { id: "promotion-save", description: saved.name })
      allowNextNavigation()
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        setErrors(normalizeServerErrors(error.errors))
        scrollToFirstError()
      }

      const message = describePromotionError(error, "Promosi gagal disimpan. Silakan coba lagi.")
      setSubmitError(message)
      toast.error(mode === "create" ? "Promosi gagal ditambahkan" : "Promosi gagal disimpan", { id: "promotion-save", description: message })
    } finally {
      setIsSubmitting(false)
    }
  }

  const type = draft.type
  const usedMenuIds = (rows: ItemDraft[]) => new Set(rows.map((row) => row.menu.id))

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
        className="@container/promo min-w-0 rounded-2xl border border-border bg-card shadow-soft"
      >
        <div className="space-y-8 p-5 sm:p-6">
          {submitError && (
            <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {submitError}
            </p>
          )}

          <FormSection title="Informasi promosi" description="Nama tampil di kasir dan struk. Promosi dengan kode hanya berlaku bila kodenya dimasukkan.">
            <div className="grid grid-cols-1 gap-5 @xl/promo:grid-cols-[minmax(0,1fr)_220px]">
              <Field id={ids.name} label="Nama promosi" required error={errors.name}>
                <Input id={ids.name} value={draft.name} onChange={(event) => update({ name: event.target.value })} maxLength={150} placeholder="Contoh: Hemat Makan Siang" disabled={isSubmitting} className={inputClassName} />
              </Field>
              <Field label="Cara berlaku" error={errors.code} hint={usesCode ? "Berlaku hanya bila kasir memasukkan kode ini." : "Langsung dihitung di kasir saat syaratnya terpenuhi."}>
                <div role="radiogroup" aria-label="Cara promosi berlaku" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
                  {([false, true] as const).map((withCode) => (
                    <button
                      key={String(withCode)}
                      type="button"
                      role="radio"
                      aria-checked={usesCode === withCode}
                      disabled={isSubmitting}
                      onClick={() => {
                        setUsesCode(withCode)

                        if (!withCode) {
                          update({ code: "" })
                        }
                      }}
                      className={cn(
                        "h-9 rounded-lg text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        usesCode === withCode ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                      )}
                    >
                      {withCode ? "Pakai kode" : "Otomatis"}
                    </button>
                  ))}
                </div>
                {usesCode && (
                  <Input
                    id={ids.code}
                    value={draft.code}
                    onChange={(event) => update({ code: event.target.value.toUpperCase() })}
                    maxLength={50}
                    placeholder="Kode promo, mis. HEMAT20"
                    aria-label="Kode promo"
                    autoComplete="off"
                    autoFocus={draft.code === ""}
                    spellCheck={false}
                    disabled={isSubmitting}
                    className={cn(inputClassName, "font-mono uppercase animate-in fade-in-0 duration-150")}
                  />
                )}
              </Field>
              <Field id={ids.description} label="Deskripsi" className="@xl/promo:col-span-2" error={errors.description}>
                <Textarea
                  id={ids.description}
                  value={draft.description}
                  onChange={(event) => update({ description: event.target.value })}
                  maxLength={2000}
                  rows={2}
                  placeholder="Syarat singkat untuk kasir (opsional)"
                  disabled={isSubmitting}
                  className="min-h-20 resize-y rounded-xl"
                />
              </Field>
            </div>
          </FormSection>

          <Separator />

          <FormSection title="Jenis promosi" description="Menentukan cara potongan dihitung.">
            <div role="radiogroup" aria-label="Jenis promosi" className="grid gap-3 @xl/promo:grid-cols-2">
              {promotionTypes.map((definition) => {
                const Icon = definition.icon
                const isSelected = type === definition.value

                return (
                  <button
                    key={definition.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isSubmitting}
                    onClick={() => update({ type: definition.value })}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected ? "border-brand bg-brand-light/50" : "border-border hover:bg-stone-50",
                    )}
                  >
                    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset", definition.badgeClassName)}>
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">{definition.label}</span>
                      <span className="block text-xs text-muted-foreground">{definition.description}</span>
                      <span className="mt-1 block text-xs text-stone-500 italic">Contoh: {definition.example}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </FormSection>

          <Separator />

          <FormSection title="Pengaturan potongan" description={type === "BOGO" ? "Menu gratis dipilih dari yang termurah. Topping tetap dibayar." : "Besar potongan dan batasnya."}>
            <div className="grid grid-cols-1 gap-5 @xl/promo:grid-cols-2">
              {usesDiscountValue(type) && (
                <>
                  <Field label="Jenis potongan" className="@xl/promo:col-span-2">
                    <div role="radiogroup" aria-label="Jenis potongan" className="inline-grid w-full grid-cols-2 rounded-xl bg-stone-100 p-1 @xl/promo:w-72">
                      {(["PERCENTAGE", "FIXED"] as const).map((discountType) => (
                        <button
                          key={discountType}
                          type="button"
                          role="radio"
                          aria-checked={draft.discountType === discountType}
                          disabled={isSubmitting}
                          onClick={() => update({ discountType, discountValue: "" })}
                          className={cn(
                            "h-9 rounded-lg text-sm font-medium transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            draft.discountType === discountType ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
                          )}
                        >
                          {discountType === "PERCENTAGE" ? "Persen (%)" : "Nominal (Rp)"}
                        </button>
                      ))}
                    </div>
                  </Field>
                  <Field label={draft.discountType === "PERCENTAGE" ? "Besar diskon" : type === "DISCOUNT" ? "Potongan per porsi" : "Potongan"} required error={errors.discount_value}>
                    <AmountInput
                      value={draft.discountValue}
                      onChange={(discountValue) => update({ discountValue })}
                      prefix={draft.discountType === "FIXED" ? "Rp" : undefined}
                      suffix={draft.discountType === "PERCENTAGE" ? "%" : undefined}
                      disabled={isSubmitting}
                      label="Besar diskon"
                    />
                  </Field>
                  <Field label="Maksimal potongan" error={errors.maximum_discount} hint="Batas total potongan. Kosong: tanpa batas.">
                    <AmountInput value={draft.maximumDiscount} onChange={(maximumDiscount) => update({ maximumDiscount })} prefix="Rp" placeholder="Tanpa batas" disabled={isSubmitting} label="Maksimal potongan" />
                  </Field>
                </>
              )}
              {type === "BUNDLE" && (
                <Field label="Harga paket" required error={errors.bundle_price} hint="Harga untuk satu paket lengkap. Promosi dilewati bila tidak lebih murah.">
                  <AmountInput value={draft.bundlePrice} onChange={(bundlePrice) => update({ bundlePrice })} prefix="Rp" disabled={isSubmitting} label="Harga paket" />
                </Field>
              )}
              <Field label="Minimal belanja" error={errors.minimum_purchase} hint="Dicek dari subtotal sebelum diskon. Kosong: tanpa minimal.">
                <AmountInput value={draft.minimumPurchase} onChange={(minimumPurchase) => update({ minimumPurchase })} prefix="Rp" placeholder="Tanpa minimal" disabled={isSubmitting} label="Minimal belanja" />
              </Field>
            </div>
          </FormSection>

          {type !== "ORDER_DISCOUNT" && (
            <>
              <Separator />
              <FormSection
                title={type === "DISCOUNT" ? "Menu yang didiskon" : type === "BOGO" ? "Menu beli & gratis" : "Isi paket"}
                description={
                  type === "DISCOUNT"
                    ? "Setiap porsi menu ini mendapat potongan."
                    : type === "BOGO"
                      ? "Setiap kelipatan pembelian mendapat menu gratis."
                      : "Semua menu ini wajib ada untuk satu paket."
                }
              >
                <div className="space-y-5">
                  {errors.items && <ErrorText message={errors.items} />}
                  {type === "DISCOUNT" && (
                    <ItemsEditor items={draft.buyItems} onChange={(buyItems) => update({ buyItems })} excluded={usedMenuIds(draft.buyItems)} disabled={isSubmitting} pickerLabel="Tambah menu yang didiskon" />
                  )}
                  {type === "BOGO" && (
                    <div className="grid gap-5 @3xl/promo:grid-cols-2">
                      <div className="space-y-3 rounded-xl border border-border p-4">
                        <QuantityHeader title="Beli" value={draft.buyQuantity} onChange={(buyQuantity) => update({ buyQuantity })} error={errors.buy_quantity} disabled={isSubmitting} suffix="porsi dari menu berikut" />
                        <ItemsEditor items={draft.buyItems} onChange={(buyItems) => update({ buyItems })} excluded={usedMenuIds(draft.buyItems)} disabled={isSubmitting} pickerLabel="Tambah menu yang dibeli" />
                      </div>
                      <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/30 p-4">
                        <QuantityHeader title="Gratis" value={draft.getQuantity} onChange={(getQuantity) => update({ getQuantity })} error={errors.get_quantity} disabled={isSubmitting} suffix="porsi dari menu berikut" />
                        <ItemsEditor items={draft.getItems} onChange={(getItems) => update({ getItems })} excluded={usedMenuIds(draft.getItems)} disabled={isSubmitting} pickerLabel="Tambah menu gratis" />
                      </div>
                    </div>
                  )}
                  {type === "BUNDLE" && (
                    <ItemsEditor items={draft.bundleItems} onChange={(bundleItems) => update({ bundleItems })} excluded={usedMenuIds(draft.bundleItems)} disabled={isSubmitting} pickerLabel="Tambah menu ke paket" withQuantity bundlePrice={draft.bundlePrice} />
                  )}
                </div>
              </FormSection>
            </>
          )}

          <Separator />

          <FormSection title="Periode & jadwal" description="Promosi berlaku di antara tanggal mulai dan selesai. Jadwal mingguan membatasi jamnya (opsional).">
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-5 @xl/promo:grid-cols-2">
                <Field id={ids.start} label="Mulai" required error={errors.start_at}>
                  <Input id={ids.start} type="datetime-local" value={draft.startAt} onChange={(event) => update({ startAt: event.target.value })} disabled={isSubmitting} className={inputClassName} />
                </Field>
                <Field id={ids.end} label="Selesai" required error={errors.end_at}>
                  <Input id={ids.end} type="datetime-local" value={draft.endAt} min={draft.startAt || undefined} onChange={(event) => update({ endAt: event.target.value })} disabled={isSubmitting} className={inputClassName} />
                </Field>
              </div>
              <SchedulesEditor schedules={draft.schedules} onChange={(schedules) => update({ schedules })} errors={errors} disabled={isSubmitting} />
            </div>
          </FormSection>

          <Separator />

          <FormSection title="Syarat tambahan" description="Semua syarat harus terpenuhi agar promosi berlaku (opsional).">
            <ConditionsEditor conditions={draft.conditions} onChange={(conditions) => update({ conditions })} errors={errors} disabled={isSubmitting} />
          </FormSection>

          <Separator />

          <FormSection title="Batas & prioritas" description="Prioritas lebih tinggi dihitung lebih dulu. Satu porsi hanya mendapat satu promosi menu.">
            <div className="grid grid-cols-1 gap-5 @xl/promo:grid-cols-3">
              <Field label="Kuota pemakaian" error={errors.usage_limit} hint="Total untuk semua pelanggan. Kosong: tanpa batas.">
                <NumberInput value={draft.usageLimit} onChange={(usageLimit) => update({ usageLimit })} placeholder="Tanpa batas" disabled={isSubmitting} label="Kuota pemakaian" />
              </Field>
              <Field
                label="Kuota per pelanggan"
                error={errors.usage_limit_per_customer}
                hint="Belum tersedia: kasir belum mencatat pelanggan."
                warning={storedPerCustomerLimit !== null ? PER_CUSTOMER_REMOVED_NOTE(storedPerCustomerLimit) : undefined}
              >
                <NumberInput value="" onChange={() => undefined} placeholder="Tanpa batas" disabled label="Kuota per pelanggan" />
              </Field>
              <Field label="Prioritas" error={errors.priority} hint="Angka besar didahulukan.">
                <NumberInput value={draft.priority} onChange={(priority) => update({ priority })} placeholder="0" disabled={isSubmitting} label="Prioritas" />
              </Field>
              <ToggleRow
                className="@xl/promo:col-span-3"
                label="Boleh digabung"
                description={
                  draft.allowStacking
                    ? "Diskon transaksi boleh digabung dengan promosi menu yang juga boleh digabung."
                    : "Tidak digabung: diskon transaksi dilewati bila ada promosi menu yang berlaku."
                }
                checked={draft.allowStacking}
                onChange={(allowStacking) => update({ allowStacking })}
                disabled={isSubmitting}
              />
              <ToggleRow
                className="@xl/promo:col-span-3"
                label="Status aktif"
                description={draft.isActive ? "Promosi berlaku selama periodenya." : "Promosi tidak berlaku walaupun masih dalam periode."}
                checked={draft.isActive}
                onChange={(isActive) => update({ isActive })}
                disabled={isSubmitting}
              />
            </div>
          </FormSection>
        </div>

        <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/promo:flex-row @xl/promo:items-center @xl/promo:justify-between">
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
            {Object.keys(errors).length > 0 ? (
              <>
                <CircleAlert className="size-4 text-red-600" aria-hidden="true" />
                <span className="text-red-700">Ada {Object.keys(errors).length} isian yang perlu diperbaiki</span>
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
          <div className="flex gap-2 @xl/promo:shrink-0">
            <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/promo:flex-none">
              <Link to={cancelHref}>Batal</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting || (mode === "edit" && !hasChanges)} className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/promo:flex-none">
              {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan promosi" : "Simpan perubahan"}
            </Button>
          </div>
        </div>
      </form>

      <UnsavedChangesDialog blocker={blocker} />
    </>
  )
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 @3xl/promo:grid-cols-[220px_minmax(0,1fr)] @3xl/promo:gap-8">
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
    <p data-field-error className="flex items-start gap-1.5 text-sm text-red-600 animate-in fade-in-0 duration-150">
      <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      {message}
    </p>
  )
}

interface FieldProps {
  id?: string
  label: string
  required?: boolean
  hint?: string
  /** Shown instead of the hint, for a value that is valid but has a side effect. */
  warning?: string
  error?: string
  className?: string
  children: ReactNode
}

function Field({ id, label, required = false, hint, warning, error, className, children }: FieldProps) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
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
      {error ? (
        <ErrorText message={error} />
      ) : warning ? (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-900 ring-1 ring-amber-200 ring-inset">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {warning}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  )
}

interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  prefix?: string
  suffix?: string
  placeholder?: string
  disabled: boolean
  label: string
}

function AmountInput({ value, onChange, prefix, suffix, placeholder = "0", disabled, label }: AmountInputProps) {
  return (
    <div className="relative">
      {prefix && (
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground">
          {prefix}
        </span>
      )}
      <Input
        value={value}
        onChange={(event) => onChange(formatRupiahInput(event.target.value))}
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        placeholder={placeholder}
        disabled={disabled}
        className={cn(inputClassName, "text-right font-medium tabular-nums", prefix && "pl-10", suffix && "pr-10")}
      />
      {suffix && (
        <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  )
}

function NumberInput({ value, onChange, placeholder, disabled, label }: { value: string; onChange: (value: string) => void; placeholder: string; disabled: boolean; label: string }) {
  return (
    <Input
      value={value}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 9))}
      inputMode="numeric"
      autoComplete="off"
      aria-label={label}
      placeholder={placeholder}
      disabled={disabled}
      className={cn(inputClassName, "tabular-nums")}
    />
  )
}

function ToggleRow({ label, description, checked, onChange, disabled, className }: { label: string; description: string; checked: boolean; onChange: (value: boolean) => void; disabled: boolean; className?: string }) {
  const id = useId()

  return (
    <div className={cn("flex items-center justify-between gap-4 rounded-xl border border-border bg-stone-50/70 px-4 py-3.5", className)}>
      <div className="space-y-0.5">
        <label htmlFor={id} className="cursor-pointer text-sm font-medium text-foreground">
          {label}
        </label>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} className="data-checked:bg-brand" />
    </div>
  )
}

function QuantityHeader({ title, value, onChange, error, disabled, suffix }: { title: string; value: string; onChange: (value: string) => void; error?: string; disabled: boolean; suffix: string }) {
  const number = Number(value) || 0

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-foreground">{title}</span>
        <div className="flex items-center gap-1">
          <Button type="button" variant="outline" size="icon" aria-label={`Kurangi jumlah ${title.toLowerCase()}`} disabled={disabled || number <= 1} onClick={() => onChange(String(number - 1))} className="size-8 rounded-lg">
            <Minus className="size-3.5" aria-hidden="true" />
          </Button>
          <Input
            value={value}
            onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            aria-label={`Jumlah ${title.toLowerCase()}`}
            disabled={disabled}
            className="h-8 w-14 rounded-lg text-center font-semibold tabular-nums"
          />
          <Button type="button" variant="outline" size="icon" aria-label={`Tambah jumlah ${title.toLowerCase()}`} disabled={disabled || number >= 1000} onClick={() => onChange(String(number + 1))} className="size-8 rounded-lg">
            <Plus className="size-3.5" aria-hidden="true" />
          </Button>
        </div>
        <span className="text-muted-foreground">{suffix}</span>
      </div>
      {error && <ErrorText message={error} />}
    </div>
  )
}

interface ItemsEditorProps {
  items: ItemDraft[]
  onChange: (items: ItemDraft[]) => void
  excluded: ReadonlySet<number>
  disabled: boolean
  pickerLabel: string
  /** Bundle items have their own quantity. */
  withQuantity?: boolean
  /** Shows the bundle's normal price next to the bundle price. */
  bundlePrice?: string
}

function ItemsEditor({ items, onChange, excluded, disabled, pickerLabel, withQuantity = false, bundlePrice }: ItemsEditorProps) {
  const normalTotal = items.reduce((sum, item) => sum + item.menu.price * (Number(item.quantity) || 0), 0)
  const bundleAmount = bundlePrice ? Number(rupiahInputToDecimal(bundlePrice)) : null

  return (
    <div className="space-y-3">
      {items.length > 0 && (
        <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-3 px-3 py-2.5 animate-in fade-in-0 duration-150">
              <MenuThumbnail src={null} icon={UtensilsCrossed} className="size-9 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{item.menu.name}</p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-mono">{item.menu.code}</span> · {formatRupiah(item.menu.price)}
                  {item.menu.is_active === false && <span className="text-amber-700"> · menu nonaktif</span>}
                </p>
              </div>
              {withQuantity && (
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">×</span>
                  <Input
                    value={item.quantity}
                    onChange={(event) => onChange(items.map((row) => (row.key === item.key ? { ...row, quantity: event.target.value.replace(/\D/g, "").slice(0, 4) } : row)))}
                    inputMode="numeric"
                    aria-label={`Jumlah ${item.menu.name}`}
                    disabled={disabled}
                    className="h-8 w-14 rounded-lg text-center tabular-nums"
                  />
                </div>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Hapus ${item.menu.name}`}
                disabled={disabled}
                onClick={() => onChange(items.filter((row) => row.key !== item.key))}
                className="size-8 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {withQuantity && items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Harga normal paket: <span className="font-semibold text-foreground">{formatRupiah(normalTotal)}</span>
          {bundleAmount !== null && bundleAmount < normalTotal && <span className="text-emerald-700"> · hemat {formatRupiah(normalTotal - bundleAmount)}</span>}
          {bundleAmount !== null && bundleAmount >= normalTotal && <span className="text-amber-700"> · harga paket tidak lebih murah, promosi akan dilewati</span>}
        </p>
      )}
      <MenuPicker
        label={pickerLabel}
        placeholder={`${pickerLabel}…`}
        excludedIds={excluded}
        disabled={disabled}
        onSelect={(menu) => onChange([...items, { key: newKey(), menu: toMenuRef(menu), quantity: "1" }])}
      />
    </div>
  )
}

function SchedulesEditor({ schedules, onChange, errors, disabled }: { schedules: ScheduleDraft[]; onChange: (schedules: ScheduleDraft[]) => void; errors: DraftErrors; disabled: boolean }) {
  const last = schedules.at(-1)
  const addDays = (days: number[]) =>
    onChange([...schedules, ...days.map((day) => ({ key: newKey(), day, start: last?.start ?? "10:00", end: last?.end ?? "14:00" }))])

  return (
    <div className="space-y-3 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <CalendarClock className="size-4 text-muted-foreground" aria-hidden="true" />
          Jadwal mingguan
        </p>
        <span className="text-xs text-muted-foreground">{schedules.length === 0 ? "Kosong: berlaku sepanjang hari." : "Jam selesai tidak termasuk."}</span>
      </div>

      {schedules.map((schedule, index) => {
        const error = errors[`schedules.${index}.end_time`]

        return (
          <div key={schedule.key} className="space-y-1">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
              <Select value={String(schedule.day)} onValueChange={(value) => onChange(schedules.map((row) => (row.key === schedule.key ? { ...row, day: Number(value) } : row)))} disabled={disabled}>
                <SelectTrigger aria-label="Hari" className="h-10 w-full rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {weekdays.map((weekday) => (
                    <SelectItem key={weekday.value} value={String(weekday.value)}>
                      {weekday.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <div className="col-span-2 row-start-2 flex items-center gap-2 sm:col-span-1 sm:row-start-auto">
                <Input type="time" aria-label="Jam mulai" value={schedule.start} onChange={(event) => onChange(schedules.map((row) => (row.key === schedule.key ? { ...row, start: event.target.value } : row)))} disabled={disabled} className="h-10 rounded-lg" />
                <span aria-hidden="true" className="text-muted-foreground">
                  –
                </span>
                <Input
                  type="time"
                  aria-label="Jam selesai"
                  aria-invalid={Boolean(error)}
                  value={schedule.end}
                  onChange={(event) => onChange(schedules.map((row) => (row.key === schedule.key ? { ...row, end: event.target.value } : row)))}
                  disabled={disabled}
                  className="h-10 rounded-lg"
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Hapus jadwal ${weekdays.find((weekday) => weekday.value === schedule.day)?.label ?? ""}`}
                disabled={disabled}
                onClick={() => onChange(schedules.filter((row) => row.key !== schedule.key))}
                className="size-10 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
            {error && <ErrorText message={error} />}
          </div>
        )
      })}

      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={disabled} onClick={() => addDays([1])} className="h-9 gap-1.5 rounded-lg px-3">
          <Plus className="size-3.5" aria-hidden="true" />
          Tambah jadwal
        </Button>
        <Button type="button" variant="ghost" disabled={disabled} onClick={() => addDays([1, 2, 3, 4, 5])} className="h-9 rounded-lg px-3 text-muted-foreground">
          + Senin–Jumat
        </Button>
        <Button type="button" variant="ghost" disabled={disabled} onClick={() => addDays([6, 7])} className="h-9 rounded-lg px-3 text-muted-foreground">
          + Akhir pekan
        </Button>
      </div>
    </div>
  )
}

/** Names of menus used by "Wajib ada menu" conditions that were loaded from the server. */
function useMenuNames(menuIds: number[]) {
  const key = [...new Set(menuIds)].sort((a, b) => a - b).join(",")
  const load = useCallback(async (signal: AbortSignal) => {
    const ids = key === "" ? [] : key.split(",").map(Number)
    const menus = await Promise.all(ids.map((id) => menuService.get(id, signal).catch(() => null)))

    return new Map(menus.filter((menu): menu is Menu => menu !== null).map((menu) => [menu.id, menu.name]))
  }, [key])

  return useApiResource(load).data ?? new Map<number, string>()
}

function ConditionsEditor({ conditions, onChange, errors, disabled }: { conditions: ConditionDraft[]; onChange: (conditions: ConditionDraft[]) => void; errors: DraftErrors; disabled: boolean }) {
  const categories = useMenuCategoryOptions()
  const [pickedNames, setPickedNames] = useState<Record<number, string>>({})
  const loadedNames = useMenuNames(conditions.filter((condition) => condition.type === "MENU_REQUIRED" && condition.value !== "").map((condition) => Number(condition.value)))
  const setRow = (key: string, changes: Partial<ConditionDraft>) => onChange(conditions.map((row) => (row.key === key ? { ...row, ...changes } : row)))

  return (
    <div className="space-y-3">
      {conditions.length === 0 && <p className="rounded-xl border border-dashed border-border px-4 py-5 text-center text-sm text-muted-foreground">Tidak ada syarat tambahan.</p>}

      {conditions.map((condition, index) => {
        const definition = conditionTypeDefinition(condition.type)
        const error = errors[`conditions.${index}.value`]
        const menuId = Number(condition.value)

        return (
          <div key={condition.key} className="space-y-1.5 rounded-xl border border-border p-3">
            <div className="grid gap-2 sm:grid-cols-[220px_minmax(0,1fr)_auto]">
              <Select value={condition.type} onValueChange={(value) => setRow(condition.key, { type: value as ConditionDraft["type"], value: "" })} disabled={disabled}>
                <SelectTrigger aria-label="Jenis syarat" className="h-10 w-full rounded-lg">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {conditionTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="min-w-0">
                {definition.input === "amount" && (
                  <AmountInput value={condition.value} onChange={(value) => setRow(condition.key, { value })} prefix="Rp" disabled={disabled} label="Minimal total belanja" />
                )}
                {definition.input === "count" && (
                  <div className="flex items-center gap-2">
                    <NumberInput value={condition.value} onChange={(value) => setRow(condition.key, { value })} placeholder="2" disabled={disabled} label="Minimal jumlah item" />
                    <span className="shrink-0 text-sm text-muted-foreground">porsi</span>
                  </div>
                )}
                {definition.input === "category" && (
                  <Select value={condition.value} onValueChange={(value) => setRow(condition.key, { value })} disabled={disabled || categories.status !== "success"}>
                    <SelectTrigger aria-label="Kategori menu" className="h-10 w-full rounded-lg">
                      <SelectValue placeholder={categories.status === "forbidden" ? "Tidak ada akses kategori" : "Pilih kategori menu"} />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.items.map((category) => (
                        <SelectItem key={category.id} value={String(category.id)}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {definition.input === "menu" &&
                  (condition.value !== "" ? (
                    <div className="flex h-10 items-center gap-2 rounded-lg border border-brand/30 bg-brand-light/50 pr-1 pl-3">
                      <UtensilsCrossed className="size-4 shrink-0 text-brand" aria-hidden="true" />
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-brand-dark">{pickedNames[menuId] ?? loadedNames.get(menuId) ?? `Menu #${menuId}`}</span>
                      <Button type="button" variant="ghost" size="icon" aria-label="Ganti menu" disabled={disabled} onClick={() => setRow(condition.key, { value: "" })} className="size-8 rounded-md">
                        <X className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <MenuPicker
                      label="Pilih menu yang wajib ada"
                      disabled={disabled}
                      onSelect={(menu) => {
                        setPickedNames((current) => ({ ...current, [menu.id]: menu.name }))
                        setRow(condition.key, { value: String(menu.id) })
                      }}
                    />
                  ))}
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Hapus syarat"
                disabled={disabled}
                onClick={() => onChange(conditions.filter((row) => row.key !== condition.key))}
                className="size-10 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
            {error && <ErrorText message={error} />}
          </div>
        )
      })}

      <Button
        type="button"
        variant="outline"
        disabled={disabled || conditions.length >= 20}
        onClick={() => onChange([...conditions, { key: newKey(), type: "MINIMUM_ITEM_QUANTITY", value: "" }])}
        className="h-9 gap-1.5 rounded-lg px-3"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        Tambah syarat
      </Button>
    </div>
  )
}

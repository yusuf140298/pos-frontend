import { useId, useMemo, useRef, useState } from "react"
import { CircleAlert, Loader2, PackageCheck, Save, ShieldCheck } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { InventoryProductPicker } from "@/features/inventory/components/inventory-product-picker"
import { describeInventoryError, translateInventoryError } from "@/features/inventory/lib/inventory-errors"
import { dateTimeLocalToIso, formatQuantity, parseStockCountInput, toDateTimeLocalValue } from "@/features/inventory/lib/inventory-format"
import { AdjustmentLines, validateAdjustmentLine, type AdjustmentLine } from "@/features/stock-adjustments/components/adjustment-lines"
import { adjustmentTypeDefinition, adjustmentTypes } from "@/features/stock-adjustments/config/adjustment-types"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { createIdempotencyKey } from "@/lib/idempotency-key"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import { isApiError } from "@/types/api"
import type { InventoryProduct, StockAdjustmentType } from "@/types/inventory"

const NOTES_MAX_LENGTH = 1000
const REASON_MAX_LENGTH = 255
const MAX_LINES = 100

/**
 * Records a stock count (stock opname): one direction per document (increase or decrease),
 * a required reason, and the counted stock per product. The server sets each product's stock
 * to the counted value and keeps the before/after history. Cannot be undone.
 */
export default function StockAdjustmentCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/stock-adjustments")
  const dateId = useId()
  const reasonId = useId()
  const notesId = useId()

  const [transactionDate, setTransactionDate] = useState(() => toDateTimeLocalValue(new Date()))
  const [type, setType] = useState<StockAdjustmentType | null>(null)
  const [reason, setReason] = useState("")
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<AdjustmentLine[]>([])
  const [focusRequest, setFocusRequest] = useState<{ productId: number; nonce: number } | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ date?: string; type?: string; reason?: string }>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  const hasChanges = lines.length > 0 || reason.trim() !== "" || notes.trim() !== "" || type !== null
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSaving)

  const selectedIds = useMemo(() => new Set(lines.map((line) => line.product.id)), [lines])
  const totalDifference = lines.reduce((total, line) => {
    const parsed = parseStockCountInput(line.actualInput)

    return "amount" in parsed ? total + Math.abs(parsed.amount - line.product.stock) : total
  }, 0)

  const markEdited = () => {
    idempotencyKeyRef.current = createIdempotencyKey()
    setSubmitError(null)
  }

  const requestFocus = (productId: number) => setFocusRequest((current) => ({ productId, nonce: (current?.nonce ?? 0) + 1 }))

  const chooseType = (next: StockAdjustmentType) => {
    markEdited()
    setType(next)
    setFieldErrors((current) => ({ ...current, type: undefined }))
    // Messages from a previous save no longer apply to the other direction.
    setLines((current) => current.map((line) => ({ ...line, error: null })))
  }

  const addProduct = (product: InventoryProduct) => {
    if (selectedIds.has(product.id)) {
      requestFocus(product.id)
      toast.info("Barang sudah ada di daftar", { id: "adjustment-duplicate", description: product.name })

      return
    }

    if (lines.length >= MAX_LINES) {
      toast.error(`Maksimal ${MAX_LINES} jenis barang per penyesuaian`, { id: "adjustment-max-lines" })

      return
    }

    markEdited()
    setLines((current) => [...current, { product, actualInput: "", notes: "", error: null }])
    requestFocus(product.id)
  }

  const changeLine = (productId: number, changes: Partial<Pick<AdjustmentLine, "actualInput" | "notes">>) => {
    markEdited()
    setLines((current) => current.map((line) => (line.product.id === productId ? { ...line, ...changes, error: null } : line)))
  }

  const removeLine = (productId: number) => {
    markEdited()
    setLines((current) => current.filter((line) => line.product.id !== productId))
  }

  const validate = (): boolean => {
    const errors: typeof fieldErrors = {}

    if (dateTimeLocalToIso(transactionDate) === null) {
      errors.date = "Isi tanggal dan jam penyesuaian."
    }

    if (type === null) {
      errors.type = "Pilih jenis penyesuaian."
    }

    if (reason.trim() === "") {
      errors.reason = "Isi alasan penyesuaian."
    }

    setFieldErrors(errors)

    if (lines.length === 0) {
      setSubmitError("Tambahkan minimal satu barang yang dihitung.")

      return false
    }

    const lineErrors = new Map<number, string>()

    for (const line of lines) {
      const error = validateAdjustmentLine(line, type)

      if (error) {
        lineErrors.set(line.product.id, error)
      }
    }

    if (lineErrors.size > 0) {
      setLines((current) => current.map((line) => (lineErrors.has(line.product.id) ? { ...line, error: lineErrors.get(line.product.id) ?? null } : line)))
      requestFocus(lines.find((line) => lineErrors.has(line.product.id))?.product.id ?? lines[0].product.id)
    }

    return Object.keys(errors).length === 0 && lineErrors.size === 0
  }

  const applyServerErrors = (errors: Record<string, string[]>) => {
    const lineErrors = new Map<number, string>()

    lines.forEach((line, index) => {
      const message =
        errors[`items.${index}.product_id`]?.[0] ?? errors[`items.${index}.actual_stock`]?.[0] ?? errors[`items.${index}.notes`]?.[0] ?? errors[`items.${index}`]?.[0]

      if (message) {
        lineErrors.set(line.product.id, translateInventoryError(message))
      }
    })

    if (lineErrors.size > 0) {
      setLines((current) => current.map((line) => (lineErrors.has(line.product.id) ? { ...line, error: lineErrors.get(line.product.id) ?? null } : line)))
      requestFocus(lines.find((line) => lineErrors.has(line.product.id))?.product.id ?? lines[0].product.id)
    }

    setFieldErrors({
      date: errors.transaction_date?.[0] && translateInventoryError(errors.transaction_date[0]),
      type: errors.adjustment_type?.[0] && translateInventoryError(errors.adjustment_type[0]),
      reason: errors.reason?.[0] && translateInventoryError(errors.reason[0]),
    })
  }

  const save = async () => {
    if (type === null) {
      return
    }

    setIsSaving(true)
    setSubmitError(null)

    try {
      const { stockAdjustment, wasCreated } = await inventoryService.createStockAdjustment(
        {
          transaction_date: dateTimeLocalToIso(transactionDate) ?? undefined,
          adjustment_type: type,
          reason: reason.trim(),
          notes: notes.trim() === "" ? null : notes.trim(),
          items: lines.map((line) => {
            const parsed = parseStockCountInput(line.actualInput)

            return {
              product_id: line.product.id,
              actual_stock: "value" in parsed ? parsed.value : line.actualInput,
              notes: line.notes.trim() === "" ? null : line.notes.trim(),
            }
          }),
        },
        idempotencyKeyRef.current,
      )

      if (wasCreated) {
        toast.success(`Penyesuaian ${stockAdjustment.transaction_number} tersimpan`, {
          id: "adjustment-save",
          description: `Stok ${stockAdjustment.items_count ?? lines.length} jenis barang disesuaikan.`,
        })
      } else {
        toast.info("Penyesuaian ini sudah tercatat sebelumnya", { id: "adjustment-save", description: stockAdjustment.transaction_number })
      }

      setIsConfirmOpen(false)
      allowNextNavigation()
      navigate(`/stock-adjustments/${stockAdjustment.id}`, { replace: true })
    } catch (error) {
      setIsConfirmOpen(false)

      if (isApiError(error) && error.status === 422) {
        applyServerErrors(error.errors)
      }

      setSubmitError(describeInventoryError(error, "penyesuaian stok"))
    } finally {
      setIsSaving(false)
    }
  }

  const typeDefinition = type ? adjustmentTypeDefinition(type) : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Catat Penyesuaian Stok"
        description="Hasil hitung fisik (stok opname). Isi stok sebenarnya; sistem menyesuaikan stok dan mencatat selisihnya."
        actions={<BackToListButton href={listHref} />}
      />

      <div className="@container/adjustment">
        <div className="grid grid-cols-1 gap-6 @5xl/adjustment:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <section
            aria-labelledby="adjustment-details-title"
            className="rounded-2xl border border-border bg-card p-5 shadow-soft @5xl/adjustment:col-start-2 @5xl/adjustment:row-start-1"
          >
            <h2 id="adjustment-details-title" className="text-[15px] font-semibold text-foreground">
              Detail penyesuaian
            </h2>

            <fieldset className="mt-4">
              <legend className="text-sm font-medium text-foreground">
                Jenis penyesuaian <span className="text-red-600" aria-hidden="true">*</span>
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2 @md/adjustment:grid-cols-2">
                {adjustmentTypes.map((definition) => {
                  const Icon = definition.icon
                  const isSelected = type === definition.value

                  return (
                    <label
                      key={definition.value}
                      className={cn(
                        "flex cursor-pointer gap-3 rounded-xl border p-3 transition-all has-focus-visible:ring-4 has-focus-visible:ring-ring/20",
                        isSelected ? "border-brand bg-brand-light/60" : "border-border hover:border-stone-300 hover:bg-stone-50",
                        fieldErrors.type && !isSelected && "border-destructive/40",
                        isSaving && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        type="radio"
                        name="adjustment-type"
                        value={definition.value}
                        checked={isSelected}
                        onChange={() => chooseType(definition.value)}
                        disabled={isSaving}
                        className="sr-only"
                      />
                      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors", isSelected ? "bg-brand text-white" : "bg-stone-100 text-stone-500")}>
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">{definition.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{definition.description}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
              {fieldErrors.type && (
                <p role="alert" className="mt-2 text-xs font-medium text-destructive">
                  {fieldErrors.type}
                </p>
              )}
              {lines.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">Satu transaksi hanya untuk satu arah. Catat penambahan dan pengurangan secara terpisah.</p>
              )}
            </fieldset>

            <div className="mt-5 grid grid-cols-1 gap-4 @xl/adjustment:grid-cols-[240px_minmax(0,1fr)]">
              <div className="space-y-2">
                <label htmlFor={dateId} className="text-sm font-medium text-foreground">
                  Tanggal & jam hitung <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <Input
                  id={dateId}
                  type="datetime-local"
                  value={transactionDate}
                  onChange={(event) => {
                    markEdited()
                    setFieldErrors((current) => ({ ...current, date: undefined }))
                    setTransactionDate(event.target.value)
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.date)}
                  className="h-11 rounded-xl"
                />
                {fieldErrors.date && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {fieldErrors.date}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={reasonId} className="text-sm font-medium text-foreground">
                    Alasan <span className="text-red-600" aria-hidden="true">*</span>
                  </label>
                  <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                    {reason.length}/{REASON_MAX_LENGTH}
                  </span>
                </div>
                <Input
                  id={reasonId}
                  value={reason}
                  onChange={(event) => {
                    markEdited()
                    setFieldErrors((current) => ({ ...current, reason: undefined }))
                    setReason(event.target.value)
                  }}
                  maxLength={REASON_MAX_LENGTH}
                  placeholder="Contoh: Stok opname akhir bulan"
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.reason)}
                  className="h-11 rounded-xl"
                />
                {fieldErrors.reason && (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {fieldErrors.reason}
                  </p>
                )}
              </div>
              <div className="space-y-2 @xl/adjustment:col-span-2">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={notesId} className="text-sm font-medium text-foreground">
                    Catatan
                  </label>
                  <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                    {notes.length}/{NOTES_MAX_LENGTH}
                  </span>
                </div>
                <Textarea
                  id={notesId}
                  value={notes}
                  onChange={(event) => {
                    markEdited()
                    setNotes(event.target.value)
                  }}
                  rows={2}
                  maxLength={NOTES_MAX_LENGTH}
                  placeholder="Siapa yang menghitung, area gudang, dll. (opsional)"
                  disabled={isSaving}
                  className="min-h-11 resize-y rounded-xl"
                />
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
              Nama Anda dicatat otomatis sebagai pencatat penyesuaian.
            </p>
          </section>

          <div className="@5xl/adjustment:sticky @5xl/adjustment:top-24 @5xl/adjustment:col-start-1 @5xl/adjustment:row-span-2 @5xl/adjustment:row-start-1 @5xl/adjustment:flex @5xl/adjustment:max-h-[calc(100svh-7rem)] @5xl/adjustment:flex-col @5xl/adjustment:self-start">
            <InventoryProductPicker movement={type === "DECREASE" ? "out" : "in"} allowCreateProduct={false} selectedIds={selectedIds} onAdd={addProduct} disabled={isSaving} />
          </div>

          <section aria-labelledby="adjustment-lines-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft @5xl/adjustment:col-start-2">
            <div className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4">
              <h2 id="adjustment-lines-title" className="text-[15px] font-semibold text-foreground">
                Barang yang dihitung
              </h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {lines.length}/{MAX_LINES} jenis
              </span>
            </div>

            <AdjustmentLines type={type} lines={lines} onChange={changeLine} onRemove={removeLine} focusRequest={focusRequest} disabled={isSaving} />

            <div className="sticky bottom-0 z-10 space-y-3 border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm">
              {submitError && (
                <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {submitError}
                </p>
              )}
              <div className="flex flex-col gap-3 @xl/adjustment:flex-row @xl/adjustment:items-center @xl/adjustment:justify-between">
                <dl className="flex gap-6 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Jenis barang</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{lines.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Total selisih</dt>
                    <dd className="font-semibold text-foreground tabular-nums">
                      {typeDefinition ? typeDefinition.sign : ""}
                      {formatQuantity(totalDifference)}
                    </dd>
                  </div>
                </dl>
                <div className="flex gap-2">
                  <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/adjustment:flex-none">
                    <Link to={listHref}>Batal</Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={() => {
                      setSubmitError(null)

                      if (validate()) {
                        setIsConfirmOpen(true)
                      }
                    }}
                    disabled={isSaving || lines.length === 0}
                    className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/adjustment:flex-none"
                  >
                    <Save className="size-4" aria-hidden="true" />
                    Simpan penyesuaian
                  </Button>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <AlertDialog open={isConfirmOpen} onOpenChange={(open) => !isSaving && setIsConfirmOpen(open)}>
        <AlertDialogContent className="sm:max-w-lg">
          <AlertDialogHeader className="flex-row items-start gap-3.5">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
              <PackageCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <AlertDialogTitle>Simpan penyesuaian stok?</AlertDialogTitle>
              <AlertDialogDescription>
                {typeDefinition?.label}: stok {lines.length} jenis barang akan disamakan dengan hasil hitung. Transaksi tidak dapat diubah atau dihapus.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {lines.map((line) => {
              const parsed = parseStockCountInput(line.actualInput)
              const actual = "amount" in parsed ? parsed.amount : null

              return (
                <li key={line.product.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
                  <span className="min-w-0 truncate text-foreground">{line.product.name}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {formatQuantity(line.product.stock)} → <span className="font-semibold text-foreground">{actual !== null ? formatQuantity(actual) : "?"}</span>{" "}
                    {line.product.unit?.abbreviation}
                  </span>
                </li>
              )
            })}
          </ul>

          <AlertDialogFooter>
            <Button variant="outline" onClick={() => setIsConfirmOpen(false)} disabled={isSaving} className="h-10 rounded-xl px-4">
              Periksa lagi
            </Button>
            <Button onClick={() => void save()} disabled={isSaving} autoFocus className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
              {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {isSaving ? "Menyimpan…" : "Ya, simpan"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <UnsavedChangesDialog blocker={blocker} />
    </div>
  )
}

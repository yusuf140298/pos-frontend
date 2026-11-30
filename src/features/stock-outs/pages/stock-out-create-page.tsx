import { useId, useMemo, useRef, useState } from "react"
import { CircleAlert, Loader2, PackageMinus, Save, ShieldCheck, TriangleAlert } from "lucide-react"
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
import { InventoryLines, type InventoryLine } from "@/features/inventory/components/inventory-lines"
import { InventoryProductPicker } from "@/features/inventory/components/inventory-product-picker"
import { describeInventoryError, translateInventoryError } from "@/features/inventory/lib/inventory-errors"
import { dateTimeLocalToIso, formatQuantity, parseQuantityInput, toDateTimeLocalValue } from "@/features/inventory/lib/inventory-format"
import { stockOutPurposeDefinition, stockOutPurposes } from "@/features/stock-outs/config/stock-out-purposes"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { createIdempotencyKey } from "@/lib/idempotency-key"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import { isApiError } from "@/types/api"
import type { InventoryProduct, StockOutPurpose } from "@/types/inventory"

const NOTES_MAX_LENGTH = 1000
/** StoreStockOutRequest (inherits StoreStockInRequest::MAX_ITEMS). */
const MAX_LINES = 100

/**
 * Records goods leaving the stock: date, purpose, notes and one line per product. A quantity
 * may not exceed the stock (checked here for quick feedback and again by the API under a lock).
 * Saving lowers the stock and cannot be undone, so it asks for confirmation first.
 *
 * Every submission carries an Idempotency-Key; retrying the same content never takes the
 * stock out twice, and any edit makes a new key.
 */
export default function StockOutCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/stock-outs")
  const dateId = useId()
  const notesId = useId()
  const purposeLegendId = useId()

  const [transactionDate, setTransactionDate] = useState(() => toDateTimeLocalValue(new Date()))
  const [purpose, setPurpose] = useState<StockOutPurpose | null>(null)
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<InventoryLine[]>([])
  const [focusRequest, setFocusRequest] = useState<{ productId: number; nonce: number } | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [purposeError, setPurposeError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  const hasChanges = lines.length > 0 || notes.trim() !== "" || purpose !== null
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSaving)

  const selectedIds = useMemo(() => new Set(lines.map((line) => line.product.id)), [lines])
  const totalQuantity = lines.reduce((total, line) => {
    const parsed = parseQuantityInput(line.qtyInput)

    return "amount" in parsed ? total + parsed.amount : total
  }, 0)

  const markEdited = () => {
    idempotencyKeyRef.current = createIdempotencyKey()
    setSubmitError(null)
  }

  const requestFocus = (productId: number) => setFocusRequest((current) => ({ productId, nonce: (current?.nonce ?? 0) + 1 }))

  const addProduct = (product: InventoryProduct) => {
    if (selectedIds.has(product.id)) {
      requestFocus(product.id)
      toast.info("Barang sudah ada di daftar", { id: "stock-out-duplicate", description: `${product.name} · ubah jumlahnya di sana.` })

      return
    }

    if (product.stock <= 0) {
      toast.error("Stok barang ini habis", { id: "stock-out-empty", description: product.name })

      return
    }

    if (lines.length >= MAX_LINES) {
      toast.error(`Maksimal ${MAX_LINES} jenis barang per transaksi`, { id: "stock-out-max-lines" })

      return
    }

    markEdited()
    setLines((current) => [...current, { product, qtyInput: "", error: null }])
    requestFocus(product.id)
  }

  const changeQty = (productId: number, value: string) => {
    markEdited()
    setLines((current) => current.map((line) => (line.product.id === productId ? { ...line, qtyInput: value, error: null } : line)))
  }

  const removeLine = (productId: number) => {
    markEdited()
    setLines((current) => current.filter((line) => line.product.id !== productId))
  }

  /** Quantity problems for one line: format, then the stock shown when the product was picked. */
  const lineError = (line: InventoryLine): string | null => {
    const parsed = parseQuantityInput(line.qtyInput)

    if ("error" in parsed) {
      return parsed.error
    }

    if (parsed.amount > line.product.stock) {
      return `Melebihi stok tersedia. Stok saat ini ${formatQuantity(line.product.stock)}.`
    }

    return null
  }

  const validate = (): boolean => {
    const isDateValid = dateTimeLocalToIso(transactionDate) !== null

    if (!isDateValid) {
      setDateError("Isi tanggal dan jam transaksi.")
    }

    if (purpose === null) {
      setPurposeError("Pilih tujuan pengeluaran barang.")
    }

    if (lines.length === 0) {
      setSubmitError("Tambahkan minimal satu barang.")

      return false
    }

    const lineErrors = new Map<number, string>()

    for (const line of lines) {
      const error = lineError(line)

      if (error) {
        lineErrors.set(line.product.id, error)
      }
    }

    if (lineErrors.size > 0) {
      setLines((current) => current.map((line) => (lineErrors.has(line.product.id) ? { ...line, error: lineErrors.get(line.product.id) ?? null } : line)))
      requestFocus(lines.find((line) => lineErrors.has(line.product.id))?.product.id ?? lines[0].product.id)
    }

    return isDateValid && purpose !== null && lineErrors.size === 0
  }

  const openConfirm = () => {
    setSubmitError(null)

    if (validate()) {
      setIsConfirmOpen(true)
    }
  }

  /** Maps "items.<index>.*" errors onto the submitted lines (same order as sent). */
  const applyServerErrors = (errors: Record<string, string[]>) => {
    const lineErrors = new Map<number, string>()

    lines.forEach((line, index) => {
      const message = errors[`items.${index}.product_id`]?.[0] ?? errors[`items.${index}.qty`]?.[0] ?? errors[`items.${index}`]?.[0]

      if (message) {
        lineErrors.set(line.product.id, translateInventoryError(message))
      }
    })

    if (lineErrors.size > 0) {
      setLines((current) => current.map((line) => (lineErrors.has(line.product.id) ? { ...line, error: lineErrors.get(line.product.id) ?? null } : line)))
      requestFocus(lines.find((line) => lineErrors.has(line.product.id))?.product.id ?? lines[0].product.id)
    }

    if (errors.transaction_date?.[0]) {
      setDateError(translateInventoryError(errors.transaction_date[0]))
    }

    if (errors.purpose?.[0]) {
      setPurposeError(translateInventoryError(errors.purpose[0]))
    }
  }

  const save = async () => {
    if (purpose === null) {
      return
    }

    setIsSaving(true)
    setSubmitError(null)

    try {
      const { stockOut, wasCreated } = await inventoryService.createStockOut(
        {
          transaction_date: dateTimeLocalToIso(transactionDate) ?? undefined,
          purpose,
          notes: notes.trim() === "" ? null : notes.trim(),
          items: lines.map((line) => {
            const parsed = parseQuantityInput(line.qtyInput)

            return { product_id: line.product.id, qty: "value" in parsed ? parsed.value : line.qtyInput }
          }),
        },
        idempotencyKeyRef.current,
      )

      if (wasCreated) {
        toast.success(`Barang keluar ${stockOut.transaction_number} tersimpan`, {
          id: "stock-out-save",
          description: `Stok ${stockOut.items_count ?? lines.length} jenis barang berkurang.`,
        })
      } else {
        toast.info("Transaksi ini sudah tercatat sebelumnya", {
          id: "stock-out-save",
          description: `${stockOut.transaction_number} · stok tidak dikurangi dua kali.`,
        })
      }

      setIsConfirmOpen(false)
      allowNextNavigation()
      navigate(`/stock-outs/${stockOut.id}`, { replace: true })
    } catch (error) {
      setIsConfirmOpen(false)

      if (isApiError(error) && error.status === 422) {
        applyServerErrors(error.errors)
      }

      setSubmitError(describeInventoryError(error, "barang keluar"))
    } finally {
      setIsSaving(false)
    }
  }

  const emptiedLines = lines.filter((line) => {
    const parsed = parseQuantityInput(line.qtyInput)

    return "amount" in parsed && parsed.amount === line.product.stock
  })

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Catat Barang Keluar"
        description="Pilih barang yang keluar, tujuan, dan jumlahnya. Stok berkurang setelah transaksi disimpan."
        actions={<BackToListButton href={listHref} />}
      />

      <div className="@container/stock-out">
        <div className="grid grid-cols-1 gap-6 @5xl/stock-out:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* Transaction details */}
          <section
            aria-labelledby="stock-out-details-title"
            className="rounded-2xl border border-border bg-card p-5 shadow-soft @5xl/stock-out:col-start-2 @5xl/stock-out:row-start-1"
          >
            <h2 id="stock-out-details-title" className="text-[15px] font-semibold text-foreground">
              Detail transaksi
            </h2>

            <fieldset className="mt-4" aria-describedby={purposeError ? `${purposeLegendId}-error` : undefined}>
              <legend id={purposeLegendId} className="text-sm font-medium text-foreground">
                Tujuan pengeluaran <span className="text-red-600" aria-hidden="true">*</span>
              </legend>
              <div className="mt-2 grid grid-cols-1 gap-2 @md/stock-out:grid-cols-2 @3xl/stock-out:grid-cols-3">
                {stockOutPurposes.map((definition) => {
                  const Icon = definition.icon
                  const isSelected = purpose === definition.value

                  return (
                    <label
                      key={definition.value}
                      className={cn(
                        "relative flex cursor-pointer gap-3 rounded-xl border p-3 transition-all has-focus-visible:ring-4 has-focus-visible:ring-ring/20",
                        isSelected ? "border-brand bg-brand-light/60" : "border-border hover:border-stone-300 hover:bg-stone-50",
                        purposeError && !isSelected && "border-destructive/40",
                        isSaving && "cursor-not-allowed opacity-60",
                      )}
                    >
                      <input
                        type="radio"
                        name="stock-out-purpose"
                        value={definition.value}
                        checked={isSelected}
                        onChange={() => {
                          markEdited()
                          setPurposeError(null)
                          setPurpose(definition.value)
                        }}
                        disabled={isSaving}
                        className="sr-only"
                      />
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                          isSelected ? "bg-brand text-white" : "bg-stone-100 text-stone-500",
                        )}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-foreground">{definition.label}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{definition.description}</span>
                        <span className="mt-1 block text-[11px] leading-snug text-stone-400">Jurnal: {definition.account}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
              {purposeError && (
                <p id={`${purposeLegendId}-error`} role="alert" className="mt-2 text-xs font-medium text-destructive">
                  {purposeError}
                </p>
              )}
            </fieldset>

            <div className="mt-5 grid grid-cols-1 gap-4 @xl/stock-out:grid-cols-[240px_minmax(0,1fr)]">
              <div className="space-y-2">
                <label htmlFor={dateId} className="text-sm font-medium text-foreground">
                  Tanggal & jam keluar <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <Input
                  id={dateId}
                  type="datetime-local"
                  value={transactionDate}
                  onChange={(event) => {
                    markEdited()
                    setDateError(null)
                    setTransactionDate(event.target.value)
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(dateError)}
                  className="h-11 rounded-xl"
                />
                {dateError ? (
                  <p role="alert" className="text-xs font-medium text-destructive">
                    {dateError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">Nomor transaksi dibuat otomatis dari tanggal ini.</p>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <label htmlFor={notesId} className="text-sm font-medium text-foreground">
                    Catatan {purpose === "other" && <span className="text-xs font-normal text-muted-foreground">(jelaskan alasannya)</span>}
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
                  placeholder={purpose === "transfer" ? "Contoh: Dipindahkan ke cabang Bekasi" : "Contoh: Kemasan sobek saat bongkar muat (opsional)"}
                  disabled={isSaving}
                  className="min-h-11 resize-y rounded-xl"
                />
              </div>
            </div>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
              Nama Anda dicatat otomatis sebagai pencatat transaksi.
            </p>
          </section>

          {/* Product search */}
          <div className="@5xl/stock-out:sticky @5xl/stock-out:top-24 @5xl/stock-out:col-start-1 @5xl/stock-out:row-span-2 @5xl/stock-out:row-start-1 @5xl/stock-out:flex @5xl/stock-out:max-h-[calc(100svh-7rem)] @5xl/stock-out:flex-col @5xl/stock-out:self-start">
            <InventoryProductPicker movement="out" selectedIds={selectedIds} onAdd={addProduct} disabled={isSaving} />
          </div>

          {/* Lines + save */}
          <section aria-labelledby="stock-out-lines-title" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft @5xl/stock-out:col-start-2">
            <div className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4">
              <h2 id="stock-out-lines-title" className="text-[15px] font-semibold text-foreground">
                Barang yang keluar
              </h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {lines.length}/{MAX_LINES} jenis
              </span>
            </div>

            <InventoryLines movement="out" lines={lines} onQtyChange={changeQty} onRemove={removeLine} focusRequest={focusRequest} disabled={isSaving} />

            <div className="sticky bottom-0 z-10 space-y-3 border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm">
              {submitError && (
                <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {submitError}
                </p>
              )}
              <div className="flex flex-col gap-3 @xl/stock-out:flex-row @xl/stock-out:items-center @xl/stock-out:justify-between">
                <dl className="flex gap-6 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Jenis barang</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{lines.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Total qty keluar</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{formatQuantity(totalQuantity)}</dd>
                  </div>
                </dl>
                <div className="flex gap-2">
                  <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/stock-out:flex-none">
                    <Link to={listHref}>Batal</Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={openConfirm}
                    disabled={isSaving || lines.length === 0}
                    className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/stock-out:flex-none"
                  >
                    <Save className="size-4" aria-hidden="true" />
                    Simpan barang keluar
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
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 ring-1 ring-red-200 ring-inset">
              <PackageMinus className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <AlertDialogTitle>Simpan barang keluar?</AlertDialogTitle>
              <AlertDialogDescription>
                Stok {lines.length} jenis barang akan berkurang untuk{" "}
                <strong className="font-semibold text-foreground">{purpose ? stockOutPurposeDefinition(purpose).label.toLowerCase() : "-"}</strong>. Transaksi yang sudah
                disimpan tidak dapat diubah atau dihapus.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {lines.map((line) => {
              const parsed = parseQuantityInput(line.qtyInput)
              const amount = "amount" in parsed ? parsed.amount : null

              return (
                <li key={line.product.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate text-foreground">{line.product.name}</span>
                    <span className="block text-xs text-muted-foreground tabular-nums">
                      Stok {formatQuantity(line.product.stock)} → {amount !== null ? formatQuantity(line.product.stock - amount) : "?"}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-red-600 tabular-nums">
                    −{amount !== null ? formatQuantity(amount) : "?"} {line.product.unit?.abbreviation}
                  </span>
                </li>
              )
            })}
          </ul>

          {emptiedLines.length > 0 && (
            <p className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Stok {emptiedLines.map((line) => line.product.name).join(", ")} akan habis (0).
            </p>
          )}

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

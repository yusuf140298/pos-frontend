import { useId, useMemo, useRef, useState } from "react"
import { CircleAlert, Loader2, PackagePlus, Save, ShieldCheck } from "lucide-react"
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
import {
  dateTimeLocalToIso,
  formatQuantity,
  parseQuantityInput,
  toDateTimeLocalValue,
} from "@/features/inventory/lib/inventory-format"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { createIdempotencyKey } from "@/lib/idempotency-key"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import { isApiError } from "@/types/api"
import type { InventoryProduct } from "@/types/inventory"

const NOTES_MAX_LENGTH = 1000
/** StoreStockInRequest::MAX_ITEMS */
const MAX_LINES = 100

/**
 * Records goods received: date, notes and one line per product (existing products only).
 * Saving raises the stock and cannot be undone, so it asks for confirmation first.
 *
 * Every submission carries an Idempotency-Key. Retrying the same content (e.g. after a
 * timeout) reuses the key, so the server never adds the stock twice; any edit makes a new key.
 */
export default function StockInCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/stock-ins")
  const dateId = useId()
  const notesId = useId()

  const [transactionDate, setTransactionDate] = useState(() => toDateTimeLocalValue(new Date()))
  const [notes, setNotes] = useState("")
  const [lines, setLines] = useState<InventoryLine[]>([])
  const [focusRequest, setFocusRequest] = useState<{ productId: number; nonce: number } | null>(null)
  const [dateError, setDateError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const idempotencyKeyRef = useRef(createIdempotencyKey())

  const hasChanges = lines.length > 0 || notes.trim() !== ""
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSaving)

  const selectedIds = useMemo(() => new Set(lines.map((line) => line.product.id)), [lines])
  const totalQuantity = lines.reduce((total, line) => {
    const parsed = parseQuantityInput(line.qtyInput)

    return "amount" in parsed ? total + parsed.amount : total
  }, 0)

  /** Any change to the content means a different submission. */
  const markEdited = () => {
    idempotencyKeyRef.current = createIdempotencyKey()
    setSubmitError(null)
  }

  const requestFocus = (productId: number) => setFocusRequest((current) => ({ productId, nonce: (current?.nonce ?? 0) + 1 }))

  const addProduct = (product: InventoryProduct) => {
    if (selectedIds.has(product.id)) {
      requestFocus(product.id)
      toast.info("Barang sudah ada di daftar", { id: "stock-in-duplicate", description: `${product.name} · ubah jumlahnya di sana.` })

      return
    }

    if (lines.length >= MAX_LINES) {
      toast.error(`Maksimal ${MAX_LINES} jenis barang per transaksi`, { id: "stock-in-max-lines" })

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

  /** Checks the form like the API does, marks invalid lines and focuses the first one. */
  const validate = (): boolean => {
    const isDateValid = dateTimeLocalToIso(transactionDate) !== null

    if (!isDateValid) {
      setDateError("Isi tanggal dan jam transaksi.")
    }

    if (lines.length === 0) {
      setSubmitError("Tambahkan minimal satu barang.")

      return false
    }

    const lineErrors = new Map<number, string>()

    for (const line of lines) {
      const parsed = parseQuantityInput(line.qtyInput)

      if ("error" in parsed) {
        lineErrors.set(line.product.id, parsed.error)
      }
    }

    if (lineErrors.size > 0) {
      setLines((current) => current.map((line) => (lineErrors.has(line.product.id) ? { ...line, error: lineErrors.get(line.product.id) ?? null } : line)))
      requestFocus(lines.find((line) => lineErrors.has(line.product.id))?.product.id ?? lines[0].product.id)
    }

    return isDateValid && lineErrors.size === 0
  }

  const openConfirm = () => {
    setSubmitError(null)

    if (validate()) {
      setIsConfirmOpen(true)
    }
  }

  const save = async () => {
    setIsSaving(true)
    setSubmitError(null)

    try {
      const { stockIn, wasCreated } = await inventoryService.createStockIn(
        {
          transaction_date: dateTimeLocalToIso(transactionDate) ?? undefined,
          notes: notes.trim() === "" ? null : notes.trim(),
          items: lines.map((line) => {
            const parsed = parseQuantityInput(line.qtyInput)

            return { product_id: line.product.id, qty: "value" in parsed ? parsed.value : line.qtyInput }
          }),
        },
        idempotencyKeyRef.current,
      )

      if (wasCreated) {
        toast.success(`Barang masuk ${stockIn.transaction_number} tersimpan`, {
          id: "stock-in-save",
          description: `Stok ${stockIn.items_count ?? lines.length} jenis barang bertambah.`,
        })
      } else {
        toast.info("Transaksi ini sudah tercatat sebelumnya", {
          id: "stock-in-save",
          description: `${stockIn.transaction_number} · stok tidak ditambah dua kali.`,
        })
      }

      setIsConfirmOpen(false)
      allowNextNavigation()
      navigate(`/stock-ins/${stockIn.id}`, { replace: true })
    } catch (error) {
      setIsConfirmOpen(false)

      if (isApiError(error) && error.status === 422) {
        applyServerErrors(error.errors)
      }

      setSubmitError(describeInventoryError(error, "barang masuk"))
    } finally {
      setIsSaving(false)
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
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Catat Barang Masuk"
        description="Pilih barang yang diterima dan isi jumlahnya. Stok bertambah setelah transaksi disimpan."
        actions={<BackToListButton href={listHref} />}
      />

      <div className="@container/stock-in">
        <div className="grid grid-cols-1 gap-6 @5xl/stock-in:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          {/* Transaction details */}
          <section
            aria-labelledby="stock-in-details-title"
            className="rounded-2xl border border-border bg-card p-5 shadow-soft @5xl/stock-in:col-start-2 @5xl/stock-in:row-start-1"
          >
            <h2 id="stock-in-details-title" className="text-[15px] font-semibold text-foreground">
              Detail transaksi
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 @xl/stock-in:grid-cols-[240px_minmax(0,1fr)]">
              <div className="space-y-2">
                <label htmlFor={dateId} className="text-sm font-medium text-foreground">
                  Tanggal & jam diterima <span className="text-red-600" aria-hidden="true">*</span>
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
                  placeholder="Contoh: Pembelian dari pemasok, nomor faktur 1234 (opsional)"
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
          <div className="@5xl/stock-in:sticky @5xl/stock-in:top-24 @5xl/stock-in:flex @5xl/stock-in:flex-col @5xl/stock-in:col-start-1 @5xl/stock-in:row-span-2 @5xl/stock-in:row-start-1 @5xl/stock-in:max-h-[calc(100svh-7rem)] @5xl/stock-in:self-start">
            <InventoryProductPicker movement="in" selectedIds={selectedIds} onAdd={addProduct} disabled={isSaving} />
          </div>

          {/* Lines + save */}
          <section
            aria-labelledby="stock-in-lines-title"
            className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft @5xl/stock-in:col-start-2"
          >
            <div className="flex items-baseline justify-between gap-3 border-b border-border px-5 py-4">
              <h2 id="stock-in-lines-title" className="text-[15px] font-semibold text-foreground">
                Barang yang diterima
              </h2>
              <span className="text-xs text-muted-foreground tabular-nums">
                {lines.length}/{MAX_LINES} jenis
              </span>
            </div>

            <InventoryLines movement="in" lines={lines} onQtyChange={changeQty} onRemove={removeLine} focusRequest={focusRequest} disabled={isSaving} />

            <div className="sticky bottom-0 z-10 space-y-3 border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm">
              {submitError && (
                <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 animate-in fade-in-0 slide-in-from-bottom-1 duration-200">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {submitError}
                </p>
              )}
              <div className="flex flex-col gap-3 @xl/stock-in:flex-row @xl/stock-in:items-center @xl/stock-in:justify-between">
                <dl className="flex gap-6 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Jenis barang</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{lines.length}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Total qty</dt>
                    <dd className="font-semibold text-foreground tabular-nums">{formatQuantity(totalQuantity)}</dd>
                  </div>
                </dl>
                <div className="flex gap-2">
                  <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/stock-in:flex-none">
                    <Link to={listHref}>Batal</Link>
                  </Button>
                  <Button
                    type="button"
                    onClick={openConfirm}
                    disabled={isSaving || lines.length === 0}
                    className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/stock-in:flex-none"
                  >
                    <Save className="size-4" aria-hidden="true" />
                    Simpan barang masuk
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
              <PackagePlus className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <AlertDialogTitle>Simpan barang masuk?</AlertDialogTitle>
              <AlertDialogDescription>
                Stok {lines.length} jenis barang akan bertambah. Transaksi yang sudah disimpan tidak dapat diubah atau dihapus.
              </AlertDialogDescription>
            </div>
          </AlertDialogHeader>

          <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {lines.map((line) => {
              const parsed = parseQuantityInput(line.qtyInput)

              return (
                <li key={line.product.id} className="flex items-center justify-between gap-3 px-3.5 py-2 text-sm">
                  <span className="min-w-0 truncate text-foreground">{line.product.name}</span>
                  <span className={cn("shrink-0 font-semibold tabular-nums", "amount" in parsed ? "text-emerald-700" : "text-destructive")}>
                    +{"amount" in parsed ? formatQuantity(parsed.amount) : "?"} {line.product.unit?.abbreviation}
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

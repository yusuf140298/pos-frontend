import { useEffect, useRef } from "react"
import { ArrowRight, ClipboardList, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { formatQuantity, parseStockCountInput } from "@/features/inventory/lib/inventory-format"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { cn } from "@/lib/utils"
import type { InventoryProduct, StockAdjustmentType } from "@/types/inventory"

export const LINE_NOTES_MAX_LENGTH = 500

export interface AdjustmentLine {
  product: InventoryProduct
  /** Counted stock as typed. */
  actualInput: string
  notes: string
  error: string | null
}

/**
 * Same rules as StockAdjustmentService::planLines: the counted stock must differ from the
 * system stock, and lie above it for an increase or below it for a decrease.
 */
export function validateAdjustmentLine(line: AdjustmentLine, type: StockAdjustmentType | null): string | null {
  const parsed = parseStockCountInput(line.actualInput)

  if ("error" in parsed) {
    return parsed.error
  }

  const system = line.product.stock
  const current = formatQuantity(system)

  if (parsed.amount === system) {
    return `Sama dengan stok sistem (${current}), tidak ada yang disesuaikan.`
  }

  if (type === "INCREASE" && parsed.amount < system) {
    return `Penambahan stok butuh stok fisik di atas stok sistem (${current}).`
  }

  if (type === "DECREASE" && parsed.amount > system) {
    return `Pengurangan stok butuh stok fisik di bawah stok sistem (${current}).`
  }

  return null
}

interface AdjustmentLinesProps {
  type: StockAdjustmentType | null
  lines: AdjustmentLine[]
  onChange: (productId: number, changes: Partial<Pick<AdjustmentLine, "actualInput" | "notes">>) => void
  onRemove: (productId: number) => void
  focusRequest: { productId: number; nonce: number } | null
  disabled?: boolean
}

/**
 * Counted products: system stock, the counted (physical) stock, and the resulting difference.
 * A line whose difference goes the wrong way for the chosen type is flagged right away.
 */
export function AdjustmentLines({ type, lines, onChange, onRemove, focusRequest, disabled = false }: AdjustmentLinesProps) {
  const inputRefs = useRef(new Map<number, HTMLInputElement>())

  useEffect(() => {
    if (!focusRequest) {
      return
    }

    const input = inputRefs.current.get(focusRequest.productId)
    input?.focus()
    input?.select()
    input?.scrollIntoView({ behavior: "smooth", block: "nearest" })
  }, [focusRequest])

  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
        <span className="flex size-12 items-center justify-center rounded-2xl border border-dashed border-stone-300 text-stone-400">
          <ClipboardList className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-foreground">Belum ada barang dihitung</p>
        <p className="max-w-xs text-sm text-muted-foreground">Cari barang yang dihitung, lalu isi stok fisiknya. Sistem menyesuaikan stok ke angka tersebut.</p>
      </div>
    )
  }

  return (
    <ol className="divide-y divide-border">
      {lines.map((line, index) => {
        const { product } = line
        const parsed = parseStockCountInput(line.actualInput)
        const difference = "amount" in parsed ? parsed.amount - product.stock : null
        const liveError = line.actualInput.trim() !== "" ? validateAdjustmentLine(line, type) : null
        const message = line.error ?? liveError
        const inputId = `adjustment-actual-${product.id}`
        const notesId = `adjustment-notes-${product.id}`
        const errorId = `${inputId}-error`

        return (
          <li
            key={product.id}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5 animate-in fade-in-0 slide-in-from-top-1 duration-200",
              focusRequest?.productId === product.id && "animate-row-highlight",
            )}
          >
            <span className="mt-2.5 w-5 text-right text-xs text-muted-foreground tabular-nums">{index + 1}.</span>

            <div className="min-w-0 space-y-2.5">
              <div className="flex items-center gap-3">
                <ProductThumbnail src={product.image_url} className="size-10" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{product.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    <span className="font-mono">{product.code}</span>
                    {product.category && ` · ${product.category.name}`}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-end gap-x-4 gap-y-2">
                <div>
                  <p className="text-xs font-medium text-muted-foreground">Stok sistem</p>
                  <p className="mt-1 flex h-9 items-center text-sm font-semibold text-foreground tabular-nums">
                    {formatQuantity(product.stock)} <span className="ml-1 text-xs font-normal text-muted-foreground">{product.unit?.abbreviation}</span>
                  </p>
                </div>
                <div>
                  <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
                    Stok fisik
                  </label>
                  <div className="relative mt-1">
                    <Input
                      id={inputId}
                      ref={(element) => {
                        if (element) {
                          inputRefs.current.set(product.id, element)
                        } else {
                          inputRefs.current.delete(product.id)
                        }
                      }}
                      value={line.actualInput}
                      onChange={(event) => onChange(product.id, { actualInput: event.target.value.replace(/[^\d.,]/g, "") })}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      disabled={disabled}
                      aria-invalid={Boolean(message)}
                      aria-describedby={message ? errorId : undefined}
                      className={cn("h-9 w-32 rounded-lg pr-12 text-right font-semibold tabular-nums", message && "border-destructive")}
                    />
                    {product.unit && (
                      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                        {product.unit.abbreviation}
                      </span>
                    )}
                  </div>
                </div>
                <p className="flex h-9 items-center gap-1.5 text-xs text-muted-foreground tabular-nums" aria-live="polite">
                  Selisih
                  <ArrowRight className="size-3" aria-hidden="true" />
                  <span
                    className={cn(
                      "rounded-md px-1.5 py-0.5 font-semibold",
                      difference === null || difference === 0
                        ? "text-muted-foreground"
                        : difference > 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700",
                    )}
                  >
                    {difference === null ? "—" : `${difference > 0 ? "+" : difference < 0 ? "−" : ""}${formatQuantity(Math.abs(difference))}`}
                  </span>
                </p>
              </div>

              {message && (
                <p id={errorId} role="alert" className="text-xs font-medium text-destructive animate-in fade-in-0 duration-150">
                  {message}
                </p>
              )}

              <div>
                <label htmlFor={notesId} className="sr-only">
                  Catatan untuk {product.name}
                </label>
                <Input
                  id={notesId}
                  value={line.notes}
                  onChange={(event) => onChange(product.id, { notes: event.target.value })}
                  maxLength={LINE_NOTES_MAX_LENGTH}
                  placeholder="Catatan barang ini (opsional), mis. 2 dus penyok"
                  disabled={disabled}
                  className="h-8 rounded-lg text-xs"
                />
              </div>
            </div>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemove(product.id)}
                  disabled={disabled}
                  aria-label={`Hapus ${product.name} dari daftar`}
                  className="size-9 rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hapus dari daftar</TooltipContent>
            </Tooltip>
          </li>
        )
      })}
    </ol>
  )
}

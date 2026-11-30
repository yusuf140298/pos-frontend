import { useEffect, useRef, type ReactNode } from "react"
import { ArrowRight, PackageOpen, Trash2, TriangleAlert } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { formatQuantity, parseQuantityInput } from "@/features/inventory/lib/inventory-format"
import { cn } from "@/lib/utils"
import type { InventoryMovement } from "@/features/inventory/components/inventory-product-picker"
import type { InventoryProduct } from "@/types/inventory"

export interface InventoryLine {
  product: InventoryProduct
  /** Quantity as typed ("12", "12,5"). */
  qtyInput: string
  /** Message for this line (client check or server validation). */
  error: string | null
  /** Stock-ins: unit of the quantity and cost (null = the base unit). */
  unitId?: number | null
  /** Stock-ins: unit cost as typed (Rupiah format), in the line's unit. */
  unitCostInput?: string
}

interface InventoryLinesProps {
  /** "in" adds the quantity to the stock, "out" subtracts it (and may not exceed it). */
  movement: InventoryMovement
  lines: InventoryLine[]
  onQtyChange: (productId: number, value: string) => void
  onRemove: (productId: number) => void
  /** Line whose quantity field gets focus (after adding or re-selecting a product). */
  focusRequest: { productId: number; nonce: number } | null
  disabled?: boolean
  /** Unit shown next to the quantity (defaults to the base unit). */
  unitLabel?: (line: InventoryLine) => string | undefined
  /** Whether the quantity is in the base unit, so the stock preview can be computed. */
  isBaseUnit?: (line: InventoryLine) => boolean
  /** Extra fields under the quantity (stock-ins: unit and cost). */
  renderExtra?: (line: InventoryLine) => ReactNode
}

/**
 * Products on a stock-in or stock-out with their quantity. Each line previews the stock after
 * saving (current stock + or − quantity) so mistakes like an extra zero stand out, and a
 * stock-out warns when the quantity is more than the stock.
 */
export function InventoryLines({ movement, lines, onQtyChange, onRemove, focusRequest, disabled = false, unitLabel, isBaseUnit, renderExtra }: InventoryLinesProps) {
  const isOut = movement === "out"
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
          <PackageOpen className="size-5" aria-hidden="true" />
        </span>
        <p className="text-sm font-medium text-foreground">Belum ada barang</p>
        <p className="max-w-xs text-sm text-muted-foreground">
          Cari barang lalu klik untuk menambahkannya. Satu barang hanya muncul sekali per transaksi.
        </p>
      </div>
    )
  }

  return (
    <ol className="divide-y divide-border">
      {lines.map((line, index) => {
        const { product } = line
        const parsed = parseQuantityInput(line.qtyInput)
        const inBaseUnit = isBaseUnit ? isBaseUnit(line) : true
        // In another unit (e.g. dus) the server converts the quantity; the preview would be wrong.
        const projected = "amount" in parsed && inBaseUnit ? (isOut ? product.stock - parsed.amount : product.stock + parsed.amount) : null
        const quantityUnit = unitLabel ? unitLabel(line) : product.unit?.abbreviation
        const exceedsStock = isOut && projected !== null && projected < 0
        const inputId = `inventory-qty-${product.id}`
        const errorId = `${inputId}-error`
        const isFocused = focusRequest?.productId === product.id

        return (
          <li
            key={product.id}
            className={cn(
              "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5 animate-in fade-in-0 slide-in-from-top-1 duration-200",
              isFocused && "animate-row-highlight",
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

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="flex items-center gap-2">
                  <label htmlFor={inputId} className="text-xs font-medium text-muted-foreground">
                    {isOut ? "Qty keluar" : "Qty masuk"}
                  </label>
                  <div className="relative">
                    <Input
                      id={inputId}
                      ref={(element) => {
                        if (element) {
                          inputRefs.current.set(product.id, element)
                        } else {
                          inputRefs.current.delete(product.id)
                        }
                      }}
                      value={line.qtyInput}
                      onChange={(event) => onQtyChange(product.id, event.target.value.replace(/[^\d.,]/g, ""))}
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="0"
                      disabled={disabled}
                      aria-invalid={Boolean(line.error) || exceedsStock}
                      aria-describedby={line.error ? errorId : undefined}
                      className={cn("h-9 w-32 rounded-lg pr-12 text-right font-semibold tabular-nums", (line.error || exceedsStock) && "border-destructive")}
                    />
                    {quantityUnit && (
                      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                        {quantityUnit}
                      </span>
                    )}
                  </div>
                </div>

                <p className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums" aria-live="polite">
                  Stok {formatQuantity(product.stock)}
                  <ArrowRight className="size-3" aria-hidden="true" />
                  <span
                    className={cn(
                      "font-semibold",
                      projected === null ? "text-muted-foreground" : exceedsStock ? "text-destructive" : isOut ? "text-red-600" : "text-emerald-700",
                    )}
                  >
                    {projected !== null ? formatQuantity(projected) : inBaseUnit ? "—" : "dikonversi server"}
                  </span>
                  <span className="sr-only">setelah disimpan</span>
                </p>
              </div>

              {renderExtra?.(line)}

              {exceedsStock && !line.error && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-destructive animate-in fade-in-0 duration-150">
                  <TriangleAlert className="size-3.5" aria-hidden="true" />
                  Melebihi stok tersedia ({formatQuantity(product.stock)} {product.unit?.abbreviation}).
                </p>
              )}

              {line.error && (
                <p id={errorId} role="alert" className="text-xs font-medium text-destructive animate-in fade-in-0 duration-150">
                  {line.error}
                </p>
              )}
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

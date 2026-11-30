import { useState } from "react"
import { MoveHorizontal, Package, Pencil, ScrollText, Trash2 } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { InventoryTypeBadge } from "@/features/products/components/inventory-type-badge"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useHorizontalScrollEdges } from "@/hooks/use-horizontal-scroll-edges"
import { formatRupiah } from "@/lib/currency"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Product } from "@/types/product"

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })

interface ProductsTableProps {
  items: Product[]
  canUpdate: boolean
  canDelete: boolean
  /** Shows a shortcut to the product's stock card (stock_card.view). */
  canViewStockCard?: boolean
  /** Query string of the list, carried to the edit page and back. */
  listSearch: string
  onDelete: (product: Product) => void
  highlightedId: number | null
}

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })
const stickyCellClassName = "sticky z-10 bg-card transition-colors group-hover/row:bg-stone-50"
const leftShadow = "shadow-[6px_0_8px_-6px_rgb(23_23_23/0.15)]"
const rightShadow = "shadow-[-6px_0_8px_-6px_rgb(23_23_23/0.15)]"

/**
 * Products in a wide, horizontally scrollable table: the product column stays pinned on the
 * left and the actions on the right.
 */
export function ProductsTable({ items, canUpdate, canDelete, canViewStockCard = false, listSearch, onDelete, highlightedId }: ProductsTableProps) {
  const { ref, isAtStart, isAtEnd } = useHorizontalScrollEdges()
  const hasActions = canUpdate || canDelete || canViewStockCard

  return (
    <div>
      <div className="relative">
        <div
          ref={ref}
          role="region"
          aria-label="Tabel barang, dapat digeser ke samping"
          tabIndex={0}
          className="overflow-x-auto overscroll-x-contain outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <table className="w-full min-w-[1240px] caption-bottom text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(headClassName, "sticky left-0 z-20 w-[300px] pl-5", !isAtStart && leftShadow)}>Barang</TableHead>
                <TableHead className={cn(headClassName, "w-[150px]")}>Jenis</TableHead>
                <TableHead className={cn(headClassName, "w-[170px]")}>Kategori</TableHead>
                <TableHead className={cn(headClassName, "w-[140px] text-right")}>Stok</TableHead>
                <TableHead className={cn(headClassName, "w-[150px] text-right")}>Harga modal</TableHead>
                <TableHead className={cn(headClassName, "w-[150px] text-right")}>Harga</TableHead>
                <TableHead className={cn(headClassName, "w-[110px]")}>Status</TableHead>
                <TableHead className={cn(headClassName, "w-[120px]")}>Diperbarui</TableHead>
                {hasActions && (
                  <TableHead className={cn(headClassName, "sticky right-0 z-20 w-[144px] pr-5 text-right", !isAtEnd && rightShadow)}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((product) => {
                const isHighlighted = product.id === highlightedId
                const updatedAt = product.updated_at ? new Date(product.updated_at) : null

                return (
                  <TableRow key={product.id} className={cn("group/row hover:bg-stone-50", isHighlighted && "animate-row-highlight")}>
                    <TableCell className={cn(stickyCellClassName, "left-0 py-3 pl-5", isHighlighted && "animate-row-highlight", !isAtStart && leftShadow)}>
                      <div className="flex items-center gap-3">
                        <ProductThumbnail src={product.image_url} />
                        <div className="min-w-0">
                          <p className="max-w-[210px] truncate font-medium text-foreground" title={product.name}>
                            {product.name}
                          </p>
                          <p className="truncate font-mono text-xs text-muted-foreground">{product.code}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <InventoryTypeBadge type={product.inventory_type} />
                    </TableCell>
                    <TableCell className="py-3">
                      {product.category ? (
                        <span className="flex min-w-0 flex-col">
                          <span className="max-w-[150px] truncate text-foreground" title={product.category.name}>
                            {product.category.name}
                          </span>
                          <span className="font-mono text-[11px] text-muted-foreground">
                            {product.category.code}
                            {!product.category.is_active && <span className="font-sans text-amber-700"> · nonaktif</span>}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      {product.inventory_type === "RAW_MATERIAL" ? (
                        <>
                          <span className={cn("font-semibold tabular-nums", product.stock <= 0 ? "text-red-700" : product.is_low_stock ? "text-amber-700" : "text-foreground")}>
                            {quantityFormatter.format(product.stock)}
                          </span>{" "}
                          <span className="text-xs text-muted-foreground">{product.unit?.abbreviation}</span>
                          {product.minimum_stock !== null && (
                            <span className={cn("block text-[11px]", product.is_low_stock ? "font-medium text-amber-700" : "text-muted-foreground")}>
                              {product.is_low_stock ? "Menipis · " : ""}min. {quantityFormatter.format(product.minimum_stock)}
                            </span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Di register aset</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      {product.inventory_type === "RAW_MATERIAL" ? (
                        product.average_cost !== null ? (
                          <>
                            <span className="font-semibold text-foreground tabular-nums">{formatRupiah(product.average_cost)}</span>
                            <span className="block text-[11px] text-muted-foreground">rata-rata / {product.unit?.abbreviation}</span>
                          </>
                        ) : (
                          <span className="text-xs text-amber-700">Belum ada</span>
                        )
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <span className="font-semibold text-foreground tabular-nums">{formatRupiah(product.price)}</span>
                      {product.unit && <span className="block text-[11px] text-muted-foreground">per {product.unit.abbreviation}</span>}
                    </TableCell>
                    <TableCell className="py-3">
                      <ActiveStatusBadge status={product.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="py-3 text-muted-foreground tabular-nums">
                      {updatedAt ? (
                        <time dateTime={product.updated_at ?? undefined} title={formatDateTime(product.updated_at) ?? undefined}>
                          {dateFormatter.format(updatedAt)}
                        </time>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    {hasActions && (
                      <TableCell className={cn(stickyCellClassName, "right-0 py-3 pr-5", isHighlighted && "animate-row-highlight", !isAtEnd && rightShadow)}>
                        <div className="flex items-center justify-end gap-1">
                          {canViewStockCard && product.inventory_type === "RAW_MATERIAL" && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button asChild variant="ghost" size="icon" className="size-9 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark">
                                  <Link to={`/stock-card?product=${product.id}`} aria-label={`Kartu stok ${product.name}`}>
                                    <ScrollText className="size-4" aria-hidden="true" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Kartu stok</TooltipContent>
                            </Tooltip>
                          )}
                          {canUpdate && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button asChild variant="ghost" size="icon" className="size-9 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark">
                                  <Link to={`/products/${product.id}/edit`} state={{ listSearch }} aria-label={`Edit barang ${product.name}`}>
                                    <Pencil className="size-4" aria-hidden="true" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                          )}
                          {canDelete && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Hapus barang ${product.name}`}
                                  onClick={() => onDelete(product)}
                                  className="size-9 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Hapus</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-stone-950/[0.04] to-transparent transition-opacity duration-200",
            isAtEnd ? "opacity-0" : "opacity-100",
            hasActions && "right-[144px]",
          )}
        />
      </div>
      {!isAtEnd && (
        <p className="flex items-center gap-1.5 border-t border-border px-5 py-2 text-xs text-muted-foreground animate-in fade-in-0 duration-200 xl:hidden">
          <MoveHorizontal className="size-3.5" aria-hidden="true" />
          Geser tabel ke samping untuk melihat kolom lainnya.
        </p>
      )}
    </div>
  )
}

/** Square product image with an icon fallback for missing or broken images. */
export function ProductThumbnail({ src, className }: { src: string | null; className?: string }) {
  const [hasFailed, setHasFailed] = useState(false)

  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-stone-50", className)}>
      {src && !hasFailed ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setHasFailed(true)} />
      ) : (
        <Package className="size-5 text-stone-300" aria-hidden="true" />
      )}
    </span>
  )
}

import { useEffect, useId, useRef, useState } from "react"
import { Check, ChevronLeft, ChevronRight, CircleAlert, ExternalLink, Loader2, PackageSearch, Plus, RefreshCw, Search, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { formatQuantity } from "@/features/inventory/lib/inventory-format"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { inventoryService } from "@/services/inventory.service"
import type { InventoryProduct, InventoryProductListParams } from "@/types/inventory"

const SEARCH_DEBOUNCE_MS = 300
const PAGE_SIZE = 8
const ALL_VALUE = "all"

export type InventoryMovement = "in" | "out"

interface InventoryProductPickerProps {
  /** "out": products without stock cannot be picked, and new products are not offered. */
  movement: InventoryMovement
  /** Offer "add a new product" (opens the product master). Defaults to stock-ins only. */
  allowCreateProduct?: boolean
  /** Ids already on the document; they are shown as added. */
  selectedIds: ReadonlySet<number>
  onAdd: (product: InventoryProduct) => void
  disabled?: boolean
}

/**
 * Finds active products (GET /v1/inventory/products) by code or name, optionally within a
 * category. For a stock-in, unknown products are created in the product master first: a link
 * opens it in a new tab so the document being entered is not lost, then "Muat ulang" shows it.
 * For a stock-out, products without stock are shown but cannot be picked.
 */
export function InventoryProductPicker({ movement, allowCreateProduct = movement === "in", selectedIds, onAdd, disabled = false }: InventoryProductPickerProps) {
  const { can } = useAuth()
  const { categories } = useProductReferenceOptions()
  const searchId = useId()
  const timeoutRef = useRef<number | undefined>(undefined)

  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [page, setPage] = useState(1)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const params: InventoryProductListParams = { search, category_id: categoryId, page, per_page: PAGE_SIZE }
  const { status, data, error, isFetching, reload } = usePaginatedResource(inventoryService.listProducts, params)

  const changeQuery = (value: string) => {
    setQuery(value)
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => {
      setSearch(value.trim())
      setPage(1)
    }, SEARCH_DEBOUNCE_MS)
  }

  const results = data?.items ?? []
  const meta = data?.meta
  const isOut = movement === "out"
  const isOutOfStock = (product: InventoryProduct) => isOut && product.stock <= 0
  const firstAddable = results.find((product) => !selectedIds.has(product.id) && !isOutOfStock(product))

  return (
    <section aria-labelledby="stock-in-picker-title" className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="stock-in-picker-title" className="text-[15px] font-semibold text-foreground">
            Cari barang
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={reload}
            disabled={isFetching}
            aria-label="Muat ulang daftar barang"
            className="h-8 gap-1.5 rounded-lg px-2 text-muted-foreground"
          >
            <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} aria-hidden="true" />
            Muat ulang
          </Button>
        </div>

        <div className="relative">
          <label htmlFor={searchId} className="sr-only">
            Cari kode atau nama barang
          </label>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={searchId}
            type="search"
            value={query}
            onChange={(event) => changeQuery(event.target.value)}
            onKeyDown={(event) => {
              // Enter adds the first result that is not on the list yet (handy with a barcode scanner).
              if (event.key === "Enter") {
                event.preventDefault()

                if (firstAddable && !disabled) {
                  onAdd(firstAddable)
                }
              }
            }}
            placeholder="Kode atau nama barang…"
            autoComplete="off"
            disabled={disabled}
            className="h-10 rounded-xl pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
          />
          {query !== "" && (
            <button
              type="button"
              onClick={() => changeQuery("")}
              aria-label="Hapus pencarian"
              className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {categories.status !== "forbidden" && (
          <Select
            value={categoryId === null ? ALL_VALUE : String(categoryId)}
            onValueChange={(value) => {
              setCategoryId(value === ALL_VALUE ? null : Number(value))
              setPage(1)
            }}
            disabled={categories.status !== "success" || disabled}
          >
            <SelectTrigger aria-label="Filter kategori" className={cn("h-9", categoryId !== null && "border-brand/40 bg-brand-light/50 text-brand-dark")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_VALUE}>{categories.status === "loading" ? "Memuat kategori…" : "Semua kategori"}</SelectItem>
              {categories.items
                .filter((category) => category.isActive)
                .map((category) => (
                  <SelectItem key={category.id} value={String(category.id)}>
                    {category.name}
                    <span className="font-mono text-xs font-normal text-muted-foreground"> · {category.shortName}</span>
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        )}
        <p className="text-xs text-muted-foreground">
          {isOut ? "Hanya barang aktif yang masih memiliki stok." : "Hanya barang aktif yang dapat dipilih."} Tekan Enter untuk menambah hasil teratas.
        </p>
      </div>

      <div className="min-h-48 flex-1 overflow-y-auto p-2" aria-busy={isFetching}>
        {status === "loading" && (
          <p className="flex items-center justify-center gap-2 px-3 py-10 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Memuat barang…
          </p>
        )}

        {status === "error" && (
          <div role="alert" className="flex flex-col items-center gap-2 px-3 py-10 text-center text-sm text-red-700">
            <CircleAlert className="size-5" aria-hidden="true" />
            {error?.status === 403 ? "Akun Anda tidak dapat mencari barang untuk transaksi." : (error?.message ?? "Daftar barang gagal dimuat.")}
            {error?.status !== 403 && (
              <Button type="button" variant="outline" onClick={reload} className="mt-1 h-8 gap-1.5 rounded-lg px-3">
                <RefreshCw className="size-3.5" aria-hidden="true" />
                Coba lagi
              </Button>
            )}
          </div>
        )}

        {status === "success" && results.length === 0 && (
          <div className="flex flex-col items-center gap-2 px-3 py-10 text-center">
            <PackageSearch className="size-6 text-stone-300" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">
              {search === "" ? "Belum ada barang aktif." : `Tidak ada barang aktif yang cocok dengan “${search}”.`}
            </p>
          </div>
        )}

        {status === "success" && results.length > 0 && (
          <ul aria-label="Hasil pencarian barang" className={cn("space-y-1 transition-opacity", isFetching && "opacity-60")}>
            {results.map((product) => {
              const isAdded = selectedIds.has(product.id)
              const isEmpty = isOutOfStock(product)

              return (
                <li key={product.id}>
                  <button
                    type="button"
                    onClick={() => onAdd(product)}
                    disabled={disabled || isEmpty}
                    aria-label={
                      isEmpty
                        ? `${product.name}, stok habis`
                        : isAdded
                          ? `${product.name} sudah ada di daftar, tampilkan`
                          : `Tambah ${product.name}`
                    }
                    className={cn(
                      "group/item flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60",
                      isAdded ? "bg-emerald-50/70" : !isEmpty && "hover:bg-brand-light",
                    )}
                  >
                    <ProductThumbnail src={product.image_url} className="size-10" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className="font-mono">{product.code}</span>
                        {product.category && ` · ${product.category.name}`}
                      </span>
                      <span className={cn("block text-[11px] tabular-nums", isEmpty ? "font-medium text-red-600" : "text-muted-foreground")}>
                        {isEmpty ? "Stok habis" : `Stok ${formatQuantity(product.stock)} ${product.unit?.abbreviation ?? ""}`}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isAdded
                          ? "bg-emerald-100 text-emerald-700"
                          : isEmpty
                            ? "bg-stone-100 text-stone-300"
                            : "bg-stone-100 text-stone-500 group-hover/item:bg-brand group-hover/item:text-white",
                      )}
                    >
                      {isAdded ? <Check className="size-4" /> : <Plus className="size-4" />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-border px-4 py-3">
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="tabular-nums">
              Hal. {meta.current_page} / {meta.last_page} · {meta.total} barang
            </span>
            <div className="flex gap-1">
              <Button type="button" variant="outline" size="icon" aria-label="Halaman sebelumnya" disabled={page <= 1 || isFetching} onClick={() => setPage(page - 1)} className="size-7 rounded-lg">
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Halaman berikutnya"
                disabled={page >= meta.last_page || isFetching}
                onClick={() => setPage(page + 1)}
                className="size-7 rounded-lg"
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
        {allowCreateProduct && can("products.create") && (
          <p className="text-xs text-muted-foreground">
            Barang belum terdaftar?{" "}
            <a
              href="/products/create"
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-1 font-medium text-brand-dark underline-offset-4 hover:underline"
            >
              Tambah di Data Barang
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>{" "}
            (tab baru), lalu klik “Muat ulang”.
          </p>
        )}
      </div>
    </section>
  )
}

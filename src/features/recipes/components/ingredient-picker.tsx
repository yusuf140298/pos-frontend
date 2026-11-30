import { useEffect, useId, useRef, useState } from "react"
import { Loader2, Package, Search, X } from "lucide-react"

import { Input } from "@/components/ui/input"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { productService } from "@/services/product.service"
import type { ItemType, Product, ProductListParams } from "@/types/product"

const SEARCH_DEBOUNCE_MS = 300

const baseParams: Omit<ProductListParams, "search"> = {
  inventory_type: "RAW_MATERIAL",
  category_id: null,
  unit_id: null,
  is_active: true,
  min_price: null,
  max_price: null,
  sort_by: "name",
  sort_direction: "asc",
  page: 1,
  per_page: 8,
}

interface IngredientPickerProps {
  onSelect: (product: Product) => void
  /** Products already in the recipe; shown but not selectable. */
  excludedIds: ReadonlySet<number>
  placeholder?: string
  disabled?: boolean
  /** Recipes and stock reports use raw materials (default); the asset register uses inventory assets. */
  inventoryType?: ItemType
}

/**
 * Searches active products (GET /v1/master/products, products.view) to add as ingredients.
 * An accessible combobox: type, use the arrow keys, press Enter.
 */
export function IngredientPicker({ onSelect, excludedIds, placeholder = "Tambah bahan: cari nama atau kode barang…", disabled = false, inventoryType = "RAW_MATERIAL" }: IngredientPickerProps) {
  const listboxId = useId()
  const optionPrefix = useId()
  const timeoutRef = useRef<number | undefined>(undefined)
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const { status, data, error, isFetching } = usePaginatedResource(productService.list, { ...baseParams, inventory_type: inventoryType, search })
  const results = data?.items ?? []
  const safeIndex = Math.min(activeIndex, Math.max(results.length - 1, 0))

  const choose = (product: Product) => {
    if (excludedIds.has(product.id)) {
      return
    }

    setIsOpen(false)
    setQuery("")
    onSelect(product)
  }

  return (
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={isOpen && results[safeIndex] ? `${optionPrefix}-${safeIndex}` : undefined}
        aria-label="Cari bahan baku"
        value={query}
        disabled={disabled}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(event) => {
          const value = event.target.value
          setQuery(value)
          setIsOpen(true)
          setActiveIndex(0)
          window.clearTimeout(timeoutRef.current)
          timeoutRef.current = window.setTimeout(() => setSearch(value.trim()), SEARCH_DEBOUNCE_MS)
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={() => setIsOpen(false)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            setIsOpen(true)

            if (results.length > 0) {
              setActiveIndex((safeIndex + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length)
            }
          } else if (event.key === "Enter") {
            event.preventDefault()

            if (results[safeIndex]) {
              choose(results[safeIndex])
            }
          } else if (event.key === "Escape") {
            setIsOpen(false)
          }
        }}
        className="h-11 rounded-xl pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
      />
      {isFetching && isOpen && <Loader2 aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
      {!isFetching && query !== "" && (
        <button
          type="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            setQuery("")
            setSearch("")
          }}
          aria-label="Hapus pencarian"
          className="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}

      {isOpen && (
        <div className="absolute top-full right-0 left-0 z-30 mt-2 overflow-hidden rounded-xl border border-border bg-popover shadow-soft animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150">
          {status === "error" ? (
            <p className="px-4 py-6 text-center text-sm text-red-700">
              {error?.status === 403 ? "Akun Anda tidak dapat melihat data barang (izin Barang › Lihat)." : "Daftar barang gagal dimuat. Coba lagi."}
            </p>
          ) : status === "success" && results.length === 0 ? (
            <p className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
              <Package className="size-5 text-stone-300" aria-hidden="true" />
              {inventoryType === "INVENTORY_ASSET" ? "Tidak ada barang inventaris aktif yang cocok." : "Tidak ada bahan baku aktif yang cocok."}
            </p>
          ) : (
            <ul id={listboxId} role="listbox" aria-label="Hasil pencarian barang" className="max-h-80 overflow-y-auto p-1.5">
              {results.map((product, index) => {
                const excluded = excludedIds.has(product.id)

                return (
                  <li
                    key={product.id}
                    id={`${optionPrefix}-${index}`}
                    role="option"
                    aria-selected={index === safeIndex}
                    aria-disabled={excluded}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => choose(product)}
                    className={cn("flex items-center gap-3 rounded-lg px-2.5 py-2", excluded ? "cursor-not-allowed opacity-50" : "cursor-pointer", index === safeIndex && !excluded && "bg-brand-light")}
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-stone-100">
                      <Package className="size-4 text-stone-400" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className="font-mono">{product.code}</span>
                        {product.category && ` · ${product.category.name}`}
                        {excluded && " · sudah di resep"}
                      </span>
                    </span>
                    {product.unit && <span className="shrink-0 text-xs text-muted-foreground">per {product.unit.abbreviation}</span>}
                  </li>
                )
              })}
              {status === "loading" && (
                <li className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Memuat barang…
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

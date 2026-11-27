import { useEffect, useId, useRef, useState } from "react"
import { Loader2, PackageSearch, Search, X } from "lucide-react"

import { Input } from "@/components/ui/input"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { productService } from "@/services/product.service"
import type { Product, ProductListParams } from "@/types/product"

const SEARCH_DEBOUNCE_MS = 300

const baseParams: Omit<ProductListParams, "search"> = {
  category_id: null,
  unit_id: null,
  is_active: null,
  min_price: null,
  max_price: null,
  sort_by: "name",
  sort_direction: "asc",
  page: 1,
  per_page: 8,
}

/**
 * Product search for the stock card (master products, active and inactive: an inactive product
 * still has a history). An accessible combobox: type, use the arrow keys, press Enter.
 */
interface StockCardProductSelectProps {
  onSelect: (product: Product) => void
  autoFocus?: boolean
  /** Accessible name of the search box. */
  label?: string
  placeholder?: string
  /** Extra classes for the search box, e.g. a smaller height inside a filter bar. */
  inputClassName?: string
}

export function StockCardProductSelect({
  onSelect,
  autoFocus = false,
  label = "Cari barang untuk kartu stok",
  placeholder = "Cari kode atau nama barang…",
  inputClassName,
}: StockCardProductSelectProps) {
  const listboxId = useId()
  const optionPrefix = useId()
  const timeoutRef = useRef<number | undefined>(undefined)
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const { status, data, isFetching } = usePaginatedResource(productService.list, { ...baseParams, search })
  const results = data?.items ?? []
  const safeIndex = Math.min(activeIndex, Math.max(results.length - 1, 0))

  const choose = (product: Product) => {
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
        aria-label={label}
        value={query}
        autoFocus={autoFocus}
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
        className={cn("h-11 rounded-xl pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden", inputClassName)}
      />
      {isFetching && <Loader2 aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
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
            <p className="px-4 py-6 text-center text-sm text-red-700">Daftar barang gagal dimuat. Akun Anda mungkin tidak dapat melihat data barang.</p>
          ) : status === "success" && results.length === 0 ? (
            <p className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
              <PackageSearch className="size-5 text-stone-300" aria-hidden="true" />
              Tidak ada barang yang cocok.
            </p>
          ) : (
            <ul id={listboxId} role="listbox" aria-label="Hasil pencarian barang" className="max-h-80 overflow-y-auto p-1.5">
              {results.map((product, index) => (
                <li
                  key={product.id}
                  id={`${optionPrefix}-${index}`}
                  role="option"
                  aria-selected={index === safeIndex}
                  onMouseDown={(event) => event.preventDefault()}
                  onMouseMove={() => setActiveIndex(index)}
                  onClick={() => choose(product)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2", index === safeIndex ? "bg-brand-light" : "")}
                >
                  <ProductThumbnail src={product.image_url} className="size-9" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-foreground">{product.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      <span className="font-mono">{product.code}</span>
                      {product.category && ` · ${product.category.name}`}
                      {!product.is_active && " · nonaktif"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

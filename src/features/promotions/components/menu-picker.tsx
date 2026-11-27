import { useEffect, useId, useRef, useState } from "react"
import { Loader2, Search, UtensilsCrossed, X } from "lucide-react"

import { Input } from "@/components/ui/input"
import { MenuThumbnail } from "@/features/menus/components/menu-list-ui"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuService } from "@/services/menu.service"
import type { Menu, MenuIndexParams } from "@/types/menu"

const SEARCH_DEBOUNCE_MS = 300

const baseParams: Omit<MenuIndexParams, "search"> = {
  menu_category_id: null,
  menu_type: null,
  is_active: true,
  is_available: null,
  sort_by: "name",
  sort_direction: "asc",
  page: 1,
  per_page: 8,
}

interface MenuPickerProps {
  onSelect: (menu: Menu) => void
  /** Menus already chosen; shown but not selectable. */
  excludedIds?: ReadonlySet<number>
  placeholder?: string
  label: string
  disabled?: boolean
  /** Only menus that can be ordered right now (for the simulator). */
  availableOnly?: boolean
}

/**
 * Searches active sales menus (needs menus.view). An accessible combobox: type, use the arrow
 * keys, press Enter.
 */
export function MenuPicker({ onSelect, excludedIds, placeholder = "Cari nama atau kode menu…", label, disabled = false, availableOnly = false }: MenuPickerProps) {
  const listboxId = useId()
  const optionPrefix = useId()
  const timeoutRef = useRef<number | undefined>(undefined)
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const { status, data, isFetching } = usePaginatedResource(menuService.list, { ...baseParams, is_available: availableOnly ? true : null, search })
  const results = data?.items ?? []
  const safeIndex = Math.min(activeIndex, Math.max(results.length - 1, 0))
  const isExcluded = (menu: Menu) => excludedIds?.has(menu.id) ?? false

  const choose = (menu: Menu) => {
    if (isExcluded(menu)) {
      return
    }

    setIsOpen(false)
    setQuery("")
    onSelect(menu)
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
        className="h-10 rounded-xl pr-10 pl-10 [&::-webkit-search-cancel-button]:hidden"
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
            <p className="px-4 py-6 text-center text-sm text-red-700">Daftar menu gagal dimuat. Akun Anda mungkin tidak dapat melihat data menu.</p>
          ) : status === "success" && results.length === 0 ? (
            <p className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
              <UtensilsCrossed className="size-5 text-stone-300" aria-hidden="true" />
              Tidak ada menu aktif yang cocok.
            </p>
          ) : (
            <ul id={listboxId} role="listbox" aria-label="Hasil pencarian menu" className="max-h-80 overflow-y-auto p-1.5">
              {results.map((menu, index) => {
                const excluded = isExcluded(menu)

                return (
                  <li
                    key={menu.id}
                    id={`${optionPrefix}-${index}`}
                    role="option"
                    aria-selected={index === safeIndex}
                    aria-disabled={excluded}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => choose(menu)}
                    className={cn("flex items-center gap-3 rounded-lg px-2.5 py-2", excluded ? "cursor-not-allowed opacity-50" : "cursor-pointer", index === safeIndex && !excluded && "bg-brand-light")}
                  >
                    <MenuThumbnail src={menu.image_url} icon={UtensilsCrossed} className="size-9" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{menu.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className="font-mono">{menu.code}</span>
                        {menu.category && ` · ${menu.category.name}`}
                        {!menu.is_available && " · habis"}
                        {excluded && " · sudah dipilih"}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-medium text-foreground tabular-nums">{formatRupiah(menu.price)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}

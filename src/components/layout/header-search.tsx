import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { CornerDownLeft, Search, SearchX } from "lucide-react"
import { useLocation, useNavigate } from "react-router-dom"

import { Input } from "@/components/ui/input"
import { isNavigationParent, type NavigationLink } from "@/config/navigation"
import { useNavigation } from "@/features/auth/hooks/use-navigation"
import { cn } from "@/lib/utils"

interface SearchResult extends NavigationLink {
  group: string
}

const isMacPlatform = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.userAgent)
const SHORTCUT_LABEL = isMacPlatform ? "⌘ K" : "Ctrl K"

function normalize(value: string): string {
  return value.toLocaleLowerCase("id-ID").trim()
}

/**
 * Menu search in the header (lg and up). Lists the navigation items the user may open,
 * filtered as they type; Enter or a click opens the page. Ctrl/⌘ + K focuses the field.
 * Implements the ARIA combobox pattern with a listbox popup.
 */
export function HeaderSearch() {
  const groups = useNavigation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const inputRef = useRef<HTMLInputElement>(null)
  const listboxId = useId()
  const optionIdPrefix = useId()

  const [query, setQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)

  const allItems = useMemo<SearchResult[]>(
    () =>
      groups.flatMap((group) =>
        group.items.flatMap((item) =>
          isNavigationParent(item) ? item.children.map((child) => ({ ...child, group: `${group.label} › ${item.title}` })) : [{ ...item, group: group.label }],
        ),
      ),
    [groups],
  )

  const results = useMemo(() => {
    const term = normalize(query)

    if (term === "") {
      return allItems
    }

    return allItems.filter((item) => normalize(item.title).includes(term) || normalize(item.group).includes(term))
  }, [allItems, query])

  const safeActiveIndex = Math.min(activeIndex, Math.max(results.length - 1, 0))
  const activeResult = results[safeActiveIndex]

  useEffect(() => {
    const handleShortcut = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.ctrlKey || event.metaKey)) {
        return
      }

      const input = inputRef.current

      // The field is hidden below lg; let the browser handle the shortcut there.
      if (!input || input.offsetParent === null) {
        return
      }

      event.preventDefault()
      input.focus()
      input.select()
    }

    window.addEventListener("keydown", handleShortcut)

    return () => window.removeEventListener("keydown", handleShortcut)
  }, [])

  const close = () => {
    setIsOpen(false)
    setActiveIndex(0)
  }

  const openResult = (result: SearchResult) => {
    close()
    setQuery("")
    inputRef.current?.blur()

    if (result.href !== pathname) {
      navigate(result.href)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault()

        if (!isOpen) {
          setIsOpen(true)

          return
        }

        if (results.length > 0) {
          const step = event.key === "ArrowDown" ? 1 : -1
          setActiveIndex((safeActiveIndex + step + results.length) % results.length)
        }

        return
      }
      case "Enter": {
        event.preventDefault()

        if (activeResult) {
          openResult(activeResult)
        }

        return
      }
      case "Escape": {
        if (isOpen) {
          event.preventDefault()
          close()
        } else if (query !== "") {
          setQuery("")
        } else {
          inputRef.current?.blur()
        }

        return
      }
    }
  }

  return (
    <div className="relative hidden lg:block">
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        ref={inputRef}
        type="search"
        role="combobox"
        aria-label="Cari menu"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={isOpen && activeResult ? `${optionIdPrefix}-${safeActiveIndex}` : undefined}
        aria-keyshortcuts={isMacPlatform ? "Meta+K" : "Control+K"}
        autoComplete="off"
        spellCheck={false}
        placeholder="Cari menu…"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setActiveIndex(0)
          setIsOpen(true)
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={close}
        onKeyDown={handleKeyDown}
        className="h-10 w-64 rounded-xl bg-stone-100/70 pr-14 pl-9 shadow-none transition-[width,background-color] focus-visible:bg-card xl:w-80 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md border border-border bg-card px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground"
      >
        {SHORTCUT_LABEL}
      </kbd>

      {isOpen && (
        <div className="absolute top-full right-0 z-40 mt-2 w-full min-w-72 origin-top overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-soft animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150">
          {results.length === 0 ? (
            <p role="status" className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
              <SearchX className="size-5 text-stone-400" aria-hidden="true" />
              Tidak ada menu yang cocok dengan “{query.trim()}”.
            </p>
          ) : (
            <ul id={listboxId} role="listbox" aria-label="Hasil pencarian menu" className="max-h-80 overflow-y-auto p-1.5">
              {results.map((result, index) => {
                const Icon = result.icon
                const isActive = index === safeActiveIndex
                const isCurrentPage = result.href === pathname

                return (
                  <li
                    key={result.href}
                    id={`${optionIdPrefix}-${index}`}
                    role="option"
                    aria-selected={isActive}
                    // Keep focus in the input so the click does not blur and close the list first.
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseMove={() => setActiveIndex(index)}
                    onClick={() => openResult(result)}
                    className={cn(
                      "flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                      isActive ? "bg-brand-light text-brand-dark" : "text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                        isActive ? "bg-card text-brand ring-1 ring-brand-soft" : "bg-stone-100 text-stone-500",
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{result.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.group}
                        {isCurrentPage && " · Halaman ini"}
                      </span>
                    </span>
                    {isActive && <CornerDownLeft className="size-3.5 shrink-0 text-brand" aria-hidden="true" />}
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

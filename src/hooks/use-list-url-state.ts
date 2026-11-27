import { useCallback, useEffect, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"

import { PER_PAGE_OPTIONS } from "@/components/shared/data-table-pagination"

/** Matches the backend default page size (`->paginate($filters['per_page'] ?? 15)`). */
export const DEFAULT_PER_PAGE = 15
const SEARCH_DEBOUNCE_MS = 350
const HIGHLIGHT_DURATION_MS = 2000

function readPositiveInteger(value: string | null, fallback: number): number {
  const number = Number(value)

  return Number.isInteger(number) && number > 0 ? number : fallback
}

function readPerPage(value: string | null): number {
  const number = Number(value)

  return PER_PAGE_OPTIONS.includes(number as (typeof PER_PAGE_OPTIONS)[number]) ? number : DEFAULT_PER_PAGE
}

/**
 * Filter state of a list page kept in the URL (?q=&page=&per_page=&…), so a filtered view
 * can be shared and survives a refresh. The search box is debounced: the URL (and the
 * request) only change once typing pauses, and clearing the box applies immediately.
 */
export function useListUrlState() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [searchInput, setSearchInput] = useState(() => searchParams.get("q") ?? "")
  const searchTimeoutRef = useRef<number | undefined>(undefined)

  /** Sets or removes URL filters; any change other than the page itself goes back to page 1. */
  const updateParams = useCallback(
    (changes: Record<string, string | null>) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current)

          for (const [key, value] of Object.entries(changes)) {
            if (value === null || value === "") {
              next.delete(key)
            } else {
              next.set(key, value)
            }
          }

          if (!("page" in changes)) {
            next.delete("page")
          }

          return next
        },
        { replace: true },
      )
    },
    [setSearchParams],
  )

  const changeSearch = (value: string) => {
    setSearchInput(value)
    window.clearTimeout(searchTimeoutRef.current)

    const applySearch = () => updateParams({ q: value.trim() || null })

    if (value.trim() === "") {
      applySearch()
    } else {
      searchTimeoutRef.current = window.setTimeout(applySearch, SEARCH_DEBOUNCE_MS)
    }
  }

  /** Empties the search box without touching the URL, e.g. before resetting all filters at once. */
  const clearSearchInput = () => {
    window.clearTimeout(searchTimeoutRef.current)
    setSearchInput("")
  }

  useEffect(() => () => window.clearTimeout(searchTimeoutRef.current), [])

  return {
    searchParams,
    search: searchParams.get("q") ?? "",
    page: readPositiveInteger(searchParams.get("page"), 1),
    perPage: readPerPage(searchParams.get("per_page")),
    updateParams,
    searchInput,
    changeSearch,
    clearSearchInput,
  }
}

/** Moves back to the last page when the current one no longer exists (e.g. after deleting its last row). */
export function useClampPage(
  page: number,
  lastPage: number | undefined,
  updateParams: (changes: Record<string, string | null>) => void,
): void {
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) {
      updateParams({ page: lastPage > 1 ? String(lastPage) : null })
    }
  }, [lastPage, page, updateParams])
}

/** Id of a row to highlight briefly (after a create or edit); clears itself after two seconds. */
export function useRowHighlight(initialId: number | null = null) {
  const [highlightedId, setHighlightedId] = useState<number | null>(initialId)

  useEffect(() => {
    if (highlightedId === null) {
      return
    }

    const timeout = window.setTimeout(() => setHighlightedId(null), HIGHLIGHT_DURATION_MS)

    return () => window.clearTimeout(timeout)
  }, [highlightedId])

  return [highlightedId, setHighlightedId] as const
}

import { useId } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import type { PaginationMeta } from "@/types/api"

export const PER_PAGE_OPTIONS = [10, 15, 25, 50] as const

const numberFormatter = new Intl.NumberFormat("id-ID")

type PageSlot = number | "gap-start" | "gap-end"

/** First, last, and the current page with one neighbour on each side; gaps become "…". */
function pageSlots(currentPage: number, lastPage: number): PageSlot[] {
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, index) => index + 1)
  }

  const start = Math.max(2, Math.min(currentPage - 1, lastPage - 4))
  const end = Math.min(lastPage - 1, Math.max(currentPage + 1, 5))
  const middle = Array.from({ length: end - start + 1 }, (_, index) => start + index)

  return [1, ...(start > 2 ? ["gap-start" as const] : []), ...middle, ...(end < lastPage - 1 ? ["gap-end" as const] : []), lastPage]
}

interface DataTablePaginationProps {
  meta: PaginationMeta
  /** Shown in the summary, e.g. "jabatan" → "Menampilkan 1–15 dari 40 jabatan". */
  itemLabel: string
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
  disabled?: boolean
  className?: string
}

export function DataTablePagination({
  meta,
  itemLabel,
  onPageChange,
  onPerPageChange,
  disabled = false,
  className,
}: DataTablePaginationProps) {
  const perPageId = useId()
  const { current_page: currentPage, last_page: lastPage, per_page: perPage, total } = meta

  const firstItem = total === 0 ? 0 : (currentPage - 1) * perPage + 1
  const lastItem = Math.min(currentPage * perPage, total)
  const perPageOptions = PER_PAGE_OPTIONS.includes(perPage as (typeof PER_PAGE_OPTIONS)[number])
    ? PER_PAGE_OPTIONS
    : [...PER_PAGE_OPTIONS, perPage].sort((a, b) => a - b)

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between", className)}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <p aria-live="polite">
          Menampilkan{" "}
          <span className="font-medium text-foreground tabular-nums">
            {numberFormatter.format(firstItem)}–{numberFormatter.format(lastItem)}
          </span>{" "}
          dari <span className="font-medium text-foreground tabular-nums">{numberFormatter.format(total)}</span> {itemLabel}
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor={perPageId} className="whitespace-nowrap">
            Baris per halaman
          </label>
          <Select value={String(perPage)} onValueChange={(value) => onPerPageChange(Number(value))} disabled={disabled}>
            <SelectTrigger id={perPageId} className="h-8 w-[72px] tabular-nums">
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              {perPageOptions.map((option) => (
                <SelectItem key={option} value={String(option)} className="tabular-nums">
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {lastPage > 1 && (
        <nav aria-label="Paginasi" className="flex items-center gap-1 self-end sm:self-auto">
          <Button
            variant="outline"
            size="icon"
            aria-label="Halaman sebelumnya"
            disabled={disabled || currentPage <= 1}
            onClick={() => onPageChange(currentPage - 1)}
            className="size-8 rounded-lg"
          >
            <ChevronLeft aria-hidden="true" />
          </Button>

          {/* Full page list from sm up; phones get a compact "x / y" indicator. */}
          <ol className="hidden items-center gap-1 sm:flex">
            {pageSlots(currentPage, lastPage).map((slot) =>
              typeof slot === "number" ? (
                <li key={slot}>
                  <Button
                    variant={slot === currentPage ? "default" : "ghost"}
                    aria-label={`Halaman ${slot}`}
                    aria-current={slot === currentPage ? "page" : undefined}
                    disabled={disabled}
                    onClick={() => slot !== currentPage && onPageChange(slot)}
                    className={cn(
                      "h-8 min-w-8 rounded-lg px-2 tabular-nums",
                      slot === currentPage && "pointer-events-none shadow-brand",
                    )}
                  >
                    {slot}
                  </Button>
                </li>
              ) : (
                <li key={slot} aria-hidden="true" className="px-1 text-muted-foreground">
                  …
                </li>
              ),
            )}
          </ol>
          <p className="px-2 text-sm text-muted-foreground tabular-nums sm:hidden">
            <span className="font-medium text-foreground">{currentPage}</span> / {lastPage}
          </p>

          <Button
            variant="outline"
            size="icon"
            aria-label="Halaman berikutnya"
            disabled={disabled || currentPage >= lastPage}
            onClick={() => onPageChange(currentPage + 1)}
            className="size-8 rounded-lg"
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  )
}

import { useState, type ReactNode } from "react"
import { CircleAlert, RefreshCw, Search, SearchX, X, type LucideIcon } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { ApiError } from "@/types/api"

export function SearchBox({ value, onChange, placeholder, label }: { value: string; onChange: (value: string) => void; placeholder: string; label: string }) {
  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="relative w-full min-w-0 @3xl/toolbar:max-w-md">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && value !== "" && onChange("")}
        placeholder={placeholder}
        aria-label={label}
        maxLength={100}
        className="h-10 rounded-xl pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value !== "" && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Hapus pencarian"
          className="absolute top-1/2 right-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring animate-in fade-in-0 zoom-in-90 duration-150"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </form>
  )
}

interface SegmentOption {
  value: string | null
  label: string
}

/** Segmented filter (e.g. Semua / Aktif / Nonaktif) stored as a URL value. */
export function SegmentFilter({ label, options, value, onChange }: { label: string; options: readonly SegmentOption[]; value: string | null; onChange: (value: string | null) => void }) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid w-full shrink-0 auto-cols-fr grid-flow-col rounded-xl bg-stone-100 p-1 @3xl/toolbar:inline-grid @3xl/toolbar:w-auto @3xl/toolbar:auto-cols-max"
    >
      {options.map((option) => {
        const isSelected = option.value === value

        return (
          <button
            key={option.label}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-8 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring @3xl/toolbar:px-3.5",
              isSelected ? "bg-card text-foreground shadow-sm" : "text-stone-500 hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function ToolbarSelect({ id, label, value, onChange, children }: { id: string; label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <label htmlFor={id} className="w-20 shrink-0 text-sm text-muted-foreground @xl/toolbar:w-auto">
        {label}
      </label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-9 min-w-0 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  )
}

const numberFormatter = new Intl.NumberFormat("id-ID")

/** "12 menu terdaftar" / "3 menu ditemukan" plus the reset button. */
export function ResultSummary({ total, noun, hasFilters, onReset }: { total: number | undefined; noun: string; hasFilters: boolean; onReset: () => void }) {
  return (
    <div className="flex min-h-9 items-center justify-between gap-3 @xl/toolbar:justify-start">
      {total !== undefined && (
        <p aria-live="polite" className="text-sm whitespace-nowrap text-muted-foreground">
          <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(total)}</span> {noun} {hasFilters ? "ditemukan" : "terdaftar"}
        </p>
      )}
      {hasFilters && (
        <Button variant="ghost" onClick={onReset} className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150 hover:text-foreground">
          <X className="size-3.5" aria-hidden="true" />
          Hapus filter
        </Button>
      )}
    </div>
  )
}

interface ListBodyProps {
  status: "loading" | "success" | "error"
  error: ApiError | null
  isFetching: boolean
  isEmpty: boolean
  hasFilters: boolean
  noun: string
  emptyIcon: LucideIcon
  emptyDescription: string
  emptyAction?: ReactNode
  onRetry: () => void
  onResetFilters: () => void
  children: ReactNode
}

/** Loading skeleton, error, empty states and the rows of a list card. */
export function ListBody({ status, error, isFetching, isEmpty, hasFilters, noun, emptyIcon, emptyDescription, emptyAction, onRetry, onResetFilters, children }: ListBodyProps) {
  return (
    <div className="relative" aria-busy={isFetching}>
      {isFetching && status === "success" && <span aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 animate-pulse bg-brand" />}

      {status === "loading" && (
        <div aria-label={`Memuat data ${noun}`} className="divide-y divide-border">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 px-5 py-4">
              <Skeleton className="size-11 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-3 w-64 max-w-full rounded" />
              </div>
              <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
              <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <div role="alert" className="flex flex-col items-center gap-4 px-6 py-16 text-center">
          <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
          <div>
            <p className="font-semibold text-foreground">{error?.status === 403 ? `Anda tidak memiliki akses ke data ${noun}` : `Data ${noun} tidak dapat dimuat`}</p>
            <p className="mt-1 text-sm text-muted-foreground">{error?.message}</p>
          </div>
          {error?.status !== 403 && (
            <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Coba lagi
            </Button>
          )}
        </div>
      )}

      {status === "success" &&
        isEmpty &&
        (hasFilters ? (
          <EmptyState
            icon={SearchX}
            title={`Tidak ada ${noun} yang cocok`}
            description="Coba kata kunci lain atau hapus filter yang sedang aktif."
            action={
              <Button variant="outline" className="h-10 rounded-xl px-4" onClick={onResetFilters}>
                Hapus filter
              </Button>
            }
            className="py-16"
          />
        ) : (
          <EmptyState icon={emptyIcon} title={`Belum ada ${noun}`} description={emptyDescription} action={emptyAction} className="py-16" />
        ))}

      {status === "success" && !isEmpty && <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>{children}</div>}
    </div>
  )
}

export function TypeBadge({ icon: Icon, label, className }: { icon: LucideIcon; label: string; className: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", className)}>
      <Icon className="size-3.5" aria-hidden="true" />
      {label}
    </span>
  )
}

export function CodePill({ value }: { value: string }) {
  return (
    <span className="inline-flex max-w-full items-center truncate rounded-md bg-stone-100 px-2 py-0.5 font-mono text-xs font-medium text-stone-700 ring-1 ring-stone-200 ring-inset">
      {value}
    </span>
  )
}

/** Small icon button with a tooltip, as used in the row actions. */
export function IconAction({
  icon: Icon,
  label,
  tooltip,
  onClick,
  tone = "default",
  asChild,
}: {
  icon: LucideIcon
  label: string
  tooltip: string
  onClick?: () => void
  tone?: "default" | "danger"
  /** Render a link instead (pass it as children). */
  asChild?: ReactNode
}) {
  const className = cn(
    "size-9 rounded-lg text-stone-500",
    tone === "danger" ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-brand-light hover:text-brand-dark",
  )

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {asChild ? (
          <Button asChild variant="ghost" size="icon" className={className}>
            {asChild}
          </Button>
        ) : (
          <Button variant="ghost" size="icon" aria-label={label} onClick={onClick} className={className}>
            <Icon className="size-4" aria-hidden="true" />
          </Button>
        )}
      </TooltipTrigger>
      <TooltipContent>{tooltip}</TooltipContent>
    </Tooltip>
  )
}

/** Square image with an icon fallback for missing or broken images. */
export function MenuThumbnail({ src, icon: Icon, className }: { src: string | null; icon: LucideIcon; className?: string }) {
  const [hasFailed, setHasFailed] = useState(false)

  return (
    <span className={cn("flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-stone-50", className)}>
      {src && !hasFailed ? (
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setHasFailed(true)} />
      ) : (
        <Icon className="size-5 text-stone-300" aria-hidden="true" />
      )}
    </span>
  )
}

export function RequiredMark() {
  return (
    <span className="text-red-600" aria-hidden="true">
      *
    </span>
  )
}

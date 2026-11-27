import type { ReactNode } from "react"
import { CircleAlert, FileSearch, Package, RefreshCw, SearchX, X, type LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { describeReportError } from "@/features/inventory-reports/lib/report-params"
import { ProductThumbnail } from "@/features/products/components/products-table"
import { StockCardProductSelect } from "@/features/stock-card/components/stock-card-product-select"
import { DEFAULT_PER_PAGE } from "@/hooks/use-list-url-state"
import { cn } from "@/lib/utils"
import type { ApiError, PaginationMeta } from "@/types/api"
import type { InventoryProduct } from "@/types/inventory"

export const reportHeadClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

interface TotalTileProps {
  icon: LucideIcon
  label: string
  value: string
  unit?: string
  hint?: ReactNode
  tone?: "in" | "out" | "warning" | "brand"
  isLoading?: boolean
}

const toneClassNames = {
  in: { icon: "text-emerald-600", value: "text-emerald-700" },
  out: { icon: "text-red-500", value: "text-red-600" },
  warning: { icon: "text-amber-500", value: "text-amber-700" },
  brand: { icon: "text-brand", value: "text-brand-dark" },
} as const

/** A total of the filtered report (all pages), e.g. the quantity received in the period. */
export function TotalTile({ icon: Icon, label, value, unit, hint, tone, isLoading = false }: TotalTileProps) {
  const toneClassName = tone ? toneClassNames[tone] : null

  return (
    <div className={cn("min-w-0 rounded-2xl border bg-card p-4", tone === "brand" ? "border-brand/30 bg-brand-light/40" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", toneClassName?.icon ?? "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      {isLoading ? (
        <Skeleton className="mt-2 h-6 w-28 rounded-md" />
      ) : (
        <p className={cn("mt-1.5 truncate text-lg font-semibold tracking-tight tabular-nums", toneClassName?.value ?? "text-foreground")} title={value}>
          {value} {unit && <span className="text-xs font-normal text-muted-foreground">{unit}</span>}
        </p>
      )}
      {hint && <p className="mt-0.5 truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

interface ReportResultsProps {
  label: string
  status: "loading" | "success" | "error"
  error: ApiError | null
  isFetching: boolean
  meta: PaginationMeta | undefined
  isEmpty: boolean
  hasFilters: boolean
  emptyTitle: string
  emptyDescription: string
  itemLabel: string
  onRetry: () => void
  onResetFilters: () => void
  updateParams: (changes: Record<string, string | null>) => void
  children: ReactNode
}

/** The table card of a report: skeleton, error, empty state, rows and pagination. */
export function ReportResults({
  label,
  status,
  error,
  isFetching,
  meta,
  isEmpty,
  hasFilters,
  emptyTitle,
  emptyDescription,
  itemLabel,
  onRetry,
  onResetFilters,
  updateParams,
  children,
}: ReportResultsProps) {
  return (
    <section aria-label={label} aria-busy={isFetching} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      {status === "loading" ? (
        <div className="space-y-2.5 p-5" aria-label={`Memuat ${label.toLowerCase()}`}>
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-11 rounded-lg" />
          ))}
        </div>
      ) : status === "error" ? (
        <EmptyState
          icon={CircleAlert}
          title="Laporan tidak dapat dimuat"
          description={describeReportError(error)}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {error?.status === 422 && (
                <Button variant="outline" className="h-10 rounded-xl px-4" onClick={onResetFilters}>
                  Hapus filter
                </Button>
              )}
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={onRetry}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            </div>
          }
          className="py-16"
        />
      ) : isEmpty ? (
        <EmptyState
          icon={hasFilters ? SearchX : FileSearch}
          title={hasFilters ? "Tidak ada data yang cocok" : emptyTitle}
          description={hasFilters ? "Coba ubah periode atau hapus beberapa filter." : emptyDescription}
          action={
            hasFilters ? (
              <Button variant="outline" className="h-10 rounded-xl px-4" onClick={onResetFilters}>
                Hapus filter
              </Button>
            ) : undefined
          }
          className="py-16"
        />
      ) : (
        <div className={cn("transition-opacity duration-200", isFetching && "opacity-60")}>{children}</div>
      )}

      {status === "success" && meta && meta.total > 0 && (
        <DataTablePagination
          meta={meta}
          itemLabel={itemLabel}
          disabled={isFetching}
          onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
          onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
          className="border-t border-border px-4 py-3.5 sm:px-5"
        />
      )}
    </section>
  )
}

export function ReportDateCell({ value }: { value: string | null }) {
  const date = formatTransactionDate(value)

  return date ? (
    <time dateTime={value ?? undefined} title={date.full} className="flex flex-col leading-tight whitespace-nowrap">
      <span className="text-foreground">{date.date}</span>
      <span className="text-xs text-muted-foreground">{date.time}</span>
    </time>
  ) : (
    <span className="text-muted-foreground">—</span>
  )
}

/** Transaction number, linked to its document when the user may open it. */
export function ReportDocumentLink({ number, href, permission }: { number: string; href: string | null; permission: string | null }) {
  const { can } = useAuth()

  if (href && permission && can(permission)) {
    return (
      <Link
        to={href}
        className="rounded font-mono text-sm font-medium whitespace-nowrap text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
      >
        {number}
      </Link>
    )
  }

  return <span className="font-mono text-sm whitespace-nowrap text-foreground">{number}</span>
}

export function ReportProductCell({ product }: { product: InventoryProduct | undefined }) {
  if (!product) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <div className="flex min-w-0 items-center gap-3">
      <ProductThumbnail src={product.image_url} className="size-9 rounded-lg" />
      <div className="min-w-0">
        <p className="max-w-[220px] truncate font-medium text-foreground" title={product.name}>
          {product.name}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          <span className="font-mono">{product.code}</span>
          {product.category && ` · ${product.category.name}`}
        </p>
      </div>
    </div>
  )
}

interface ReportProductFilterProps {
  id: string
  productId: number | null
  /** Name of the filtered product when the current rows show it. */
  productName: string | null
  onChange: (product: { id: number; name: string } | null) => void
}

/** Narrows a transaction report to one product. Needs products.view to search. */
export function ReportProductFilter({ id, productId, productName, onChange }: ReportProductFilterProps) {
  if (productId !== null) {
    return (
      <div id={id} className="flex h-9 min-w-0 items-center gap-2 rounded-lg border border-brand/30 bg-brand-light/50 pr-1 pl-2.5">
        <Package className="size-4 shrink-0 text-brand" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-brand-dark" title={productName ?? undefined}>
          {productName ?? "Barang terpilih"}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label="Hapus filter barang"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-brand-dark/70 outline-none hover:bg-brand-light hover:text-brand-dark focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    )
  }

  return (
    <StockCardProductSelect
      label="Filter laporan berdasarkan barang"
      placeholder="Semua barang"
      inputClassName="h-9 rounded-lg"
      onSelect={(product) => onChange({ id: product.id, name: product.name })}
    />
  )
}

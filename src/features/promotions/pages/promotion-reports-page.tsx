import { useCallback, useId, type ReactNode } from "react"
import { BadgePercent, CalendarRange, CircleAlert, Flame, Play, Receipt, TicketPercent, Wallet, X } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectItem } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { ListBody, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { PromotionCodeBadge, PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { isPromotionType, promotionTypeDefinition, promotionTypes } from "@/features/promotions/config/promotion-types"
import { describePromotionError } from "@/features/promotions/lib/promotion-errors"
import { useApiResource } from "@/hooks/use-api-resource"
import { DEFAULT_PER_PAGE, useListUrlState } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { promotionService } from "@/services/promotion.service"
import type { PromotionReportFilters } from "@/types/promotion"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

const sortOptions = {
  usages_desc: { label: "Paling sering dipakai", sort_by: "usages_count", sort_direction: "desc" },
  discount_desc: { label: "Potongan terbesar", sort_by: "total_discount", sort_direction: "desc" },
  last_used: { label: "Terakhir dipakai", sort_by: "last_used_at", sort_direction: "desc" },
  priority: { label: "Prioritas tertinggi", sort_by: "priority", sort_direction: "desc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
} as const

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "usages_desc"

const readDate = (value: string | null) => (value && DATE_PATTERN.test(value) ? value : null)

/**
 * Promotion figures built from recorded usages: summary, performance per promotion and the
 * most used ones. Needs promotion.report. Filters live in the URL.
 */
export default function PromotionReportsPage() {
  const ids = { type: useId(), sort: useId() }
  const { searchParams, page, perPage, updateParams } = useListUrlState()
  const startDate = readDate(searchParams.get("from"))
  const rawEndDate = readDate(searchParams.get("to"))
  const typeParameter = searchParams.get("type")
  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT

  const filters: PromotionReportFilters = {
    start_date: startDate,
    end_date: startDate && rawEndDate && rawEndDate < startDate ? null : rawEndDate,
    promotion_type: isPromotionType(typeParameter) ? typeParameter : null,
  }
  const filtersKey = JSON.stringify(filters)
  const hasFilters = startDate !== null || rawEndDate !== null || filters.promotion_type !== null

  const loadSummary = useCallback((signal: AbortSignal) => promotionService.summary(JSON.parse(filtersKey) as PromotionReportFilters, signal), [filtersKey])
  const loadMostUsed = useCallback((signal: AbortSignal) => promotionService.mostUsed(JSON.parse(filtersKey) as PromotionReportFilters, 5, signal), [filtersKey])
  const summary = useApiResource(loadSummary)
  const mostUsed = useApiResource(loadMostUsed)
  const performance = usePaginatedResource(promotionService.performance, {
    ...filters,
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  })

  const resetFilters = () => updateParams({ from: null, to: null, type: null })
  const totals = summary.data

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Promosi" title="Laporan Promosi" description="Pemakaian dan total potongan promosi dari transaksi yang tercatat. Periode menyaring tanggal pemakaian." />

      <div className="@container/toolbar flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 @3xl/toolbar:flex-row @3xl/toolbar:items-center">
        <div className="flex min-w-0 items-center gap-2" role="group" aria-label="Periode pemakaian">
          <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input type="date" value={startDate ?? ""} onChange={(event) => updateParams({ from: event.target.value || null })} aria-label="Dari tanggal" className="h-9 min-w-0 flex-1 rounded-lg @3xl/toolbar:w-40 @3xl/toolbar:flex-none" />
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <Input
            type="date"
            value={rawEndDate ?? ""}
            min={startDate ?? undefined}
            onChange={(event) => updateParams({ to: event.target.value || null })}
            aria-label="Sampai tanggal"
            className="h-9 min-w-0 flex-1 rounded-lg @3xl/toolbar:w-40 @3xl/toolbar:flex-none"
          />
        </div>
        <div className="@3xl/toolbar:w-64">
          <ToolbarSelect id={ids.type} label="Jenis" value={filters.promotion_type ?? ALL_VALUE} onChange={(value) => updateParams({ type: value === ALL_VALUE ? null : value })}>
            <SelectItem value={ALL_VALUE}>Semua jenis</SelectItem>
            {promotionTypes.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </ToolbarSelect>
        </div>
        {hasFilters && (
          <Button variant="ghost" onClick={resetFilters} className="h-9 gap-1.5 self-start rounded-lg px-3 text-muted-foreground @3xl/toolbar:ml-auto @3xl/toolbar:self-auto">
            <X className="size-3.5" aria-hidden="true" />
            Hapus filter
          </Button>
        )}
      </div>

      {summary.status === "error" ? (
        <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {describePromotionError(summary.error, "Ringkasan tidak dapat dimuat.")}
        </p>
      ) : (
        <section aria-label="Ringkasan promosi" className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
          <Tile icon={BadgePercent} label="Total promosi" value={totals?.promotions.total.toLocaleString("id-ID")} />
          <Tile icon={TicketPercent} label="Promosi aktif" value={totals?.promotions.active.toLocaleString("id-ID")} />
          <Tile icon={Play} label="Sedang berjalan" value={totals?.promotions.running_now.toLocaleString("id-ID")} hint="Aktif dan dalam periode" />
          <Tile icon={Receipt} label="Kali dipakai" value={totals?.usages.count.toLocaleString("id-ID")} hint={hasFilters ? "Sesuai filter" : "Sepanjang waktu"} />
          <Tile icon={Flame} label="Promosi terpakai" value={totals?.usages.promotions_used.toLocaleString("id-ID")} />
          <Tile icon={Wallet} label="Total potongan" value={totals ? formatRupiah(totals.usages.total_discount) : undefined} emphasize />
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="Performa promosi" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
          <div className="@container/toolbar flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <h2 className="font-semibold text-foreground">Performa per promosi</h2>
            <div className="sm:w-72">
              <ToolbarSelect id={ids.sort} label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
                {Object.entries(sortOptions).map(([key, option]) => (
                  <SelectItem key={key} value={key}>
                    {option.label}
                  </SelectItem>
                ))}
              </ToolbarSelect>
            </div>
          </div>

          <ListBody
            status={performance.status}
            error={performance.error}
            isFetching={performance.isFetching}
            isEmpty={(performance.data?.items.length ?? 0) === 0}
            hasFilters={filters.promotion_type !== null}
            noun="promosi"
            emptyIcon={BadgePercent}
            emptyDescription="Belum ada promosi yang dibuat."
            onRetry={performance.reload}
            onResetFilters={resetFilters}
          >
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[760px] caption-bottom text-sm">
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className={cn(headClassName, "pl-5")}>Promosi</TableHead>
                    <TableHead className={cn(headClassName, "w-40")}>Jenis</TableHead>
                    <TableHead className={cn(headClassName, "w-24 text-right")}>Dipakai</TableHead>
                    <TableHead className={cn(headClassName, "w-36 text-right")}>Total potongan</TableHead>
                    <TableHead className={cn(headClassName, "w-32 text-right")}>Rata-rata</TableHead>
                    <TableHead className={cn(headClassName, "w-36 pr-5")}>Terakhir dipakai</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(performance.data?.items ?? []).map((row) => {
                    const lastUsed = formatTransactionDate(row.last_used_at)

                    return (
                      <TableRow key={row.id} className="hover:bg-stone-50">
                        <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                          <Link to={`/promotions/${row.id}`} className="block truncate font-medium text-foreground underline-offset-4 hover:underline">
                            {row.name}
                          </Link>
                          <div className="mt-1 flex items-center gap-2">
                            <PromotionCodeBadge code={row.code} />
                            {!row.is_active && <span className="text-xs text-amber-700">nonaktif</span>}
                          </div>
                        </TableCell>
                        <TableCell className="py-3">
                          <PromotionTypeBadge type={row.promotion_type} />
                        </TableCell>
                        <TableCell className="py-3 text-right font-medium tabular-nums">{row.usages_count.toLocaleString("id-ID")}</TableCell>
                        <TableCell className="py-3 text-right font-semibold text-emerald-700 tabular-nums">{row.total_discount > 0 ? formatRupiah(row.total_discount) : "—"}</TableCell>
                        <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{row.average_discount > 0 ? formatRupiah(row.average_discount) : "—"}</TableCell>
                        <TableCell className="py-3 pr-5 text-muted-foreground">{lastUsed ? `${lastUsed.date} ${lastUsed.time}` : "Belum pernah"}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </table>
            </div>
          </ListBody>

          {performance.status === "success" && performance.data && performance.data.meta.total > 0 && (
            <DataTablePagination
              meta={performance.data.meta}
              itemLabel="promosi"
              disabled={performance.isFetching}
              onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
              onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
              className="border-t border-border px-4 py-3.5 sm:px-5"
            />
          )}
        </section>

        <aside className="space-y-6">
          <section aria-label="Promosi terlaris" className="rounded-2xl border border-border bg-card shadow-soft">
            <h2 className="flex items-center gap-2 border-b border-border px-5 py-3.5 text-sm font-semibold text-foreground">
              <Flame className="size-4 text-orange-500" aria-hidden="true" />
              Paling sering dipakai
            </h2>
            {mostUsed.status === "loading" ? (
              <div className="space-y-2 p-5">
                {Array.from({ length: 3 }, (_, index) => (
                  <Skeleton key={index} className="h-10 rounded-lg" />
                ))}
              </div>
            ) : (mostUsed.data ?? []).length === 0 ? (
              <p className="px-5 py-6 text-sm text-muted-foreground">Belum ada pemakaian pada periode ini.</p>
            ) : (
              <ol className="divide-y divide-border">
                {(mostUsed.data ?? []).map((row, index) => (
                  <li key={row.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{row.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.usages_count}× · {formatRupiah(row.total_discount)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-label="Promosi per jenis" className="rounded-2xl border border-border bg-card shadow-soft">
            <h2 className="border-b border-border px-5 py-3.5 text-sm font-semibold text-foreground">Promosi per jenis</h2>
            <ul className="divide-y divide-border">
              {promotionTypes.map((type) => {
                const definition = promotionTypeDefinition(type.value)
                const Icon = definition.icon

                return (
                  <li key={type.value} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <span className={cn("flex size-8 items-center justify-center rounded-lg ring-1 ring-inset", definition.badgeClassName)}>
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <span className="flex-1 text-foreground">{definition.label}</span>
                    <span className="font-semibold tabular-nums">{totals ? totals.promotions.by_type[type.value] ?? 0 : "—"}</span>
                  </li>
                )
              })}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Tile({ icon: Icon, label, value, hint, emphasize = false }: { icon: typeof Wallet; label: string; value: string | undefined; hint?: ReactNode; emphasize?: boolean }) {
  return (
    <div className={cn("min-w-0 rounded-2xl border bg-card p-4", emphasize ? "border-brand/30 bg-brand-light/40" : "border-border")}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className={cn("size-3.5", emphasize ? "text-brand" : "text-stone-400")} aria-hidden="true" />
        {label}
      </p>
      {value === undefined ? (
        <Skeleton className="mt-2 h-6 w-20 rounded-md" />
      ) : (
        <p className={cn("mt-1.5 truncate text-lg font-semibold tracking-tight tabular-nums", emphasize ? "text-brand-dark" : "text-foreground")}>{value}</p>
      )}
      {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

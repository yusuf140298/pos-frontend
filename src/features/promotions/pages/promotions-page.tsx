import { useId, useState } from "react"
import { BadgePercent, CalendarRange, Eye, Pencil, Plus, Trash2 } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { toast } from "sonner"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SelectItem } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteMenuRecordDialog } from "@/features/menus/components/delete-menu-record-dialog"
import { IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { readActiveFilter } from "@/features/menus/config/menu-types"
import { CustomerLimitBadge, PeriodBadge, PromotionCodeBadge, PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { describeBenefit, formatPromotionPeriod, isPromotionType, promotionTypes } from "@/features/promotions/config/promotion-types"
import { describePromotionError } from "@/features/promotions/lib/promotion-errors"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { promotionService } from "@/services/promotion.service"
import type { Promotion, PromotionListParams, PromotionScope } from "@/types/promotion"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

const scopeSegments = [
  { value: null, label: "Semua" },
  { value: "running", label: "Sedang berjalan" },
  { value: "available", label: "Bisa dipakai sekarang" },
] as const

const sortOptions = {
  newest: { label: "Terbaru dibuat", sort_by: "created_at", sort_direction: "desc" },
  priority: { label: "Prioritas tertinggi", sort_by: "priority", sort_direction: "desc" },
  start_desc: { label: "Mulai terbaru", sort_by: "start_at", sort_direction: "desc" },
  end_asc: { label: "Segera berakhir", sort_by: "end_at", sort_direction: "asc" },
  usage_desc: { label: "Paling sering dipakai", sort_by: "usage_count", sort_direction: "desc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
} as const

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "newest"

const readDate = (value: string | null) => (value && DATE_PATTERN.test(value) ? value : null)

interface DeleteDialogState {
  open: boolean
  promotion: Promotion | null
  session: number
}

/** Promotions: scope (all / running / usable now), filters, status switch and actions. */
export default function PromotionsPage() {
  const { can } = useAuth()
  const canCreate = can("promotion.create")
  const canUpdate = can("promotion.update")
  const canDelete = can("promotion.delete")
  const canManage = can("promotion.manage")
  const location = useLocation()
  const ids = { type: useId(), active: useId(), sort: useId() }

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const scopeParameter = searchParams.get("scope")
  const scope: PromotionScope = scopeParameter === "running" || scopeParameter === "available" ? scopeParameter : "all"
  const typeParameter = searchParams.get("type")
  const activeParameter = searchParams.get("active")
  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT
  const startDate = readDate(searchParams.get("from"))
  const rawEndDate = readDate(searchParams.get("to"))

  const params: PromotionListParams = {
    scope,
    search,
    promotion_type: isPromotionType(typeParameter) ? typeParameter : null,
    is_active: scope === "all" ? readActiveFilter(activeParameter) : null,
    start_date: startDate,
    end_date: startDate && rawEndDate && rawEndDate < startDate ? null : rawEndDate,
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(promotionService.list, params)
  const [highlightedId, setHighlightedId] = useRowHighlight((location.state as { highlightId?: number } | null)?.highlightId ?? null)
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({ open: false, promotion: null, session: 0 })
  const [statusOverrides, setStatusOverrides] = useState<ReadonlyMap<number, boolean>>(new Map())
  const [togglingIds, setTogglingIds] = useState<ReadonlySet<number>>(new Set())

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || params.promotion_type !== null || params.is_active !== null || startDate !== null || rawEndDate !== null || scope !== "all"

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, type: null, active: null, from: null, to: null, scope: null })
  }

  const toggleStatus = async (promotion: Promotion, isActive: boolean) => {
    setTogglingIds((current) => new Set(current).add(promotion.id))
    setStatusOverrides((current) => new Map(current).set(promotion.id, isActive))

    try {
      await promotionService.setStatus(promotion.id, isActive)
      toast.success(isActive ? "Promosi diaktifkan" : "Promosi dinonaktifkan", { id: `promotion-status-${promotion.id}`, description: promotion.name })
    } catch (toggleError) {
      setStatusOverrides((current) => {
        const next = new Map(current)
        next.delete(promotion.id)

        return next
      })
      toast.error("Status gagal diubah", { id: `promotion-status-${promotion.id}`, description: describePromotionError(toggleError, "Silakan coba lagi.") })
    } finally {
      setTogglingIds((current) => {
        const next = new Set(current)
        next.delete(promotion.id)

        return next
      })
    }
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/promotions/create" state={{ listSearch: location.search }}>
        <Plus className="size-4" aria-hidden="true" />
        Buat promosi
      </Link>
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Promosi" title="Daftar Promosi" description="Diskon menu, beli X gratis Y, paket hemat, dan diskon transaksi untuk menu yang dijual." actions={createButton} />

      <section aria-label="Daftar promosi" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nama atau kode promo…" label="Cari promosi berdasarkan nama atau kode" />
            <SegmentFilter label="Cakupan" options={scopeSegments} value={scope === "all" ? null : scope} onChange={(value) => updateParams({ scope: value, ...(value !== null && { active: null }) })} />
          </div>

          <div className="grid gap-3 @xl/toolbar:grid-cols-2 @5xl/toolbar:grid-cols-4">
            <ToolbarSelect id={ids.type} label="Jenis" value={params.promotion_type ?? ALL_VALUE} onChange={(value) => updateParams({ type: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua jenis</SelectItem>
              {promotionTypes.map((type) => (
                <SelectItem key={type.value} value={type.value}>
                  {type.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
            {scope === "all" && (
              <ToolbarSelect
                id={ids.active}
                label="Status"
                value={activeParameter === "1" || activeParameter === "0" ? activeParameter : ALL_VALUE}
                onChange={(value) => updateParams({ active: value === ALL_VALUE ? null : value })}
              >
                <SelectItem value={ALL_VALUE}>Aktif & nonaktif</SelectItem>
                <SelectItem value="1">Aktif</SelectItem>
                <SelectItem value="0">Nonaktif</SelectItem>
              </ToolbarSelect>
            )}
            <div className="flex min-w-0 items-center gap-2 @5xl/toolbar:col-span-1" role="group" aria-label="Periode berlaku">
              <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <Input type="date" value={startDate ?? ""} onChange={(event) => updateParams({ from: event.target.value || null })} aria-label="Berlaku dari tanggal" className="h-9 min-w-0 flex-1 rounded-lg" />
              <span aria-hidden="true" className="text-muted-foreground">
                –
              </span>
              <Input type="date" value={rawEndDate ?? ""} min={startDate ?? undefined} onChange={(event) => updateParams({ to: event.target.value || null })} aria-label="Berlaku sampai tanggal" className="h-9 min-w-0 flex-1 rounded-lg" />
            </div>
            <ToolbarSelect id={ids.sort} label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
              {Object.entries(sortOptions).map(([key, option]) => (
                <SelectItem key={key} value={key}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>

          <ResultSummary total={meta?.total} noun="promosi" hasFilters={hasFilters} onReset={resetFilters} />
          {scope === "available" && <p className="text-xs text-muted-foreground">Aktif, dalam periode dan jadwal saat ini, serta kuotanya belum habis.</p>}
        </div>

        <ListBody
          status={status}
          error={error}
          isFetching={isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="promosi"
          emptyIcon={BadgePercent}
          emptyDescription={canCreate ? "Buat promosi pertama, misalnya diskon 20% untuk menu andalan." : "Belum ada promosi yang terdaftar."}
          emptyAction={createButton || undefined}
          onRetry={reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-245 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Promosi</TableHead>
                  <TableHead className={cn(headClassName, "w-44")}>Jenis</TableHead>
                  <TableHead className={cn(headClassName, "w-56")}>Periode</TableHead>
                  <TableHead className={cn(headClassName, "w-28 text-right")}>Dipakai</TableHead>
                  <TableHead className={cn(headClassName, "w-20 text-right")}>Prioritas</TableHead>
                  <TableHead className={cn(headClassName, "w-32")}>Aktif</TableHead>
                  <TableHead className={cn(headClassName, "w-32 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((promotion) => {
                  const isActive = statusOverrides.get(promotion.id) ?? promotion.is_active

                  return (
                    <TableRow key={promotion.id} className={cn("hover:bg-stone-50", promotion.id === highlightedId && "animate-row-highlight")}>
                      <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                        <Link to={`/promotions/${promotion.id}`} className="block truncate font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                          {promotion.name}
                        </Link>
                        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2">
                          <PromotionCodeBadge code={promotion.code} />
                          {promotion.usage_limit_per_customer !== null && <CustomerLimitBadge />}
                          <span className="truncate text-xs text-muted-foreground">{describeBenefit(promotion)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <PromotionTypeBadge type={promotion.promotion_type} />
                      </TableCell>
                      <TableCell className="py-3">
                        <p className="text-xs text-foreground">{formatPromotionPeriod(promotion.start_at, promotion.end_at)}</p>
                        <PeriodBadge promotion={promotion} />
                      </TableCell>
                      <TableCell className="py-3 text-right tabular-nums">
                        <span className="font-medium text-foreground">{promotion.usage_count.toLocaleString("id-ID")}</span>
                        <span className="text-muted-foreground">{promotion.usage_limit ? ` / ${promotion.usage_limit.toLocaleString("id-ID")}` : ""}</span>
                      </TableCell>
                      <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{promotion.priority}</TableCell>
                      <TableCell className="py-3">
                        <label className="inline-flex items-center gap-2 text-sm">
                          <Switch
                            checked={isActive}
                            disabled={!canManage || togglingIds.has(promotion.id)}
                            onCheckedChange={(checked) => void toggleStatus(promotion, checked)}
                            aria-label={`Status ${promotion.name}`}
                            className="data-checked:bg-brand"
                          />
                          <span className={isActive ? "text-foreground" : "text-muted-foreground"}>{isActive ? "Aktif" : "Nonaktif"}</span>
                        </label>
                      </TableCell>
                      <TableCell className="py-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <IconAction
                            icon={Eye}
                            label={`Lihat ${promotion.name}`}
                            tooltip="Detail"
                            asChild={
                              <Link to={`/promotions/${promotion.id}`} state={{ listSearch: location.search }} aria-label={`Lihat ${promotion.name}`}>
                                <Eye className="size-4" aria-hidden="true" />
                              </Link>
                            }
                          />
                          {canUpdate && (
                            <IconAction
                              icon={Pencil}
                              label={`Edit ${promotion.name}`}
                              tooltip="Edit"
                              asChild={
                                <Link to={`/promotions/${promotion.id}/edit`} state={{ listSearch: location.search }} aria-label={`Edit ${promotion.name}`}>
                                  <Pencil className="size-4" aria-hidden="true" />
                                </Link>
                              }
                            />
                          )}
                          {canDelete && (
                            <IconAction
                              icon={Trash2}
                              label={`Hapus ${promotion.name}`}
                              tooltip="Hapus"
                              tone="danger"
                              onClick={() => setDeleteDialog((current) => ({ open: true, promotion, session: current.session + 1 }))}
                            />
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="promosi"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <DeleteMenuRecordDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        record={deleteDialog.promotion}
        entity="promosi"
        usageNoun={null}
        inUseHint="Promosi ini sudah dipakai di transaksi. Nonaktifkan agar tidak berlaku lagi tanpa mengubah riwayatnya."
        canDeactivate={canManage}
        remove={(promotion) => promotionService.remove(promotion.id)}
        deactivate={(promotion) => promotionService.setStatus(promotion.id, false)}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onDeactivated={(updated) => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          setStatusOverrides((current) => new Map(current).set(updated.id, false))
          setHighlightedId(updated.id)
          reload()
        }}
        onMissing={reload}
      />
    </div>
  )
}

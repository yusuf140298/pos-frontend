import { useCallback, useState, type ReactNode } from "react"
import { CalendarClock, CircleAlert, History, ListChecks, Pencil, UtensilsCrossed } from "lucide-react"
import { Link, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { useMenuCategoryOptions } from "@/features/menus/hooks/use-menu-options"
import { PeriodBadge, PromotionCodeBadge, PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { PromotionLoadError, PromotionLoading } from "@/features/promotions/components/promotion-load-state"
import { conditionTypeDefinition, describeBenefit, formatPromotionPeriod, weekdayLabel } from "@/features/promotions/config/promotion-types"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { DEFAULT_PER_PAGE } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { promotionService } from "@/services/promotion.service"
import type { Promotion, PromotionItemRole } from "@/types/promotion"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"
const roleLabels: Record<PromotionItemRole, string> = { BUY: "Dibeli", GET: "Gratis", BUNDLE: "Isi paket" }

/** Read-only view of a promotion with its menus, conditions, schedule and usage history. */
export default function PromotionDetailPage() {
  const { promotionId } = useParams()
  const id = Number(promotionId)
  const listHref = useListReturnHref("/promotions")
  const { can } = useAuth()

  const load = useCallback((signal: AbortSignal) => promotionService.get(id, signal), [id])
  const { status, data: promotion, error, reload } = useApiResource(load)

  if (status === "loading") {
    return <PromotionLoading />
  }

  if (status === "error" || !promotion) {
    return <PromotionLoadError error={error} listHref={listHref} onRetry={() => void reload().catch(() => undefined)} />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promosi"
        title={promotion.name}
        description={promotion.description ?? describeBenefit(promotion)}
        actions={
          <div className="flex gap-2">
            <BackToListButton href={listHref} />
            {can("promotion.update") && (
              <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Link to={`/promotions/${promotion.id}/edit`} state={{ listSearch: listHref.replace("/promotions", "") }}>
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {promotion.usage_limit_per_customer !== null && (
        <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Promosi ini tidak akan berlaku di kasir karena memakai kuota per pelanggan ({promotion.usage_limit_per_customer}× per pelanggan), sedangkan kasir belum mencatat
            pelanggan. {can("promotion.update") ? "Buka Edit lalu tekan Simpan perubahan: kuota per pelanggan dihapus otomatis." : "Minta admin membuka Edit promosi ini lalu menyimpannya."}
          </span>
        </p>
      )}

      <section aria-label="Ringkasan promosi" className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft sm:grid-cols-2 xl:grid-cols-4">
        <Fact label="Jenis">
          <PromotionTypeBadge type={promotion.promotion_type} />
        </Fact>
        <Fact label="Manfaat">
          <span className="font-semibold text-foreground">{describeBenefit(promotion)}</span>
        </Fact>
        <Fact label="Kode">
          <PromotionCodeBadge code={promotion.code} />
        </Fact>
        <Fact label="Status">
          <span className="flex items-center gap-2">
            <ActiveStatusBadge status={promotion.is_active ? "active" : "inactive"} />
            <PeriodBadge promotion={promotion} />
          </span>
        </Fact>
        <Fact label="Periode">{formatPromotionPeriod(promotion.start_at, promotion.end_at)}</Fact>
        <Fact label="Dipakai">
          {promotion.usage_count.toLocaleString("id-ID")} kali{promotion.usage_limit ? ` dari kuota ${promotion.usage_limit.toLocaleString("id-ID")}` : " · tanpa kuota"}
          {promotion.usage_limit_per_customer ? ` · maks. ${promotion.usage_limit_per_customer}× per pelanggan` : ""}
        </Fact>
        <Fact label="Prioritas & penggabungan">
          {promotion.priority} · {promotion.allow_stacking ? "boleh digabung" : "tidak digabung"}
        </Fact>
        <Fact label="Dibuat oleh">{promotion.created_by?.name ?? "—"}</Fact>
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <MenusCard promotion={promotion} />
        <div className="space-y-6">
          <ConditionsCard promotion={promotion} />
          <SchedulesCard promotion={promotion} />
        </div>
      </div>

      {can("promotion.report") && <UsagesCard promotionId={promotion.id} />}
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{children}</div>
    </div>
  )
}

function Card({ title, icon: Icon, children }: { title: string; icon: typeof ListChecks; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <h2 className="flex items-center gap-2 border-b border-border px-5 py-3.5 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function MenusCard({ promotion }: { promotion: Promotion }) {
  const items = promotion.items ?? []

  return (
    <Card title="Menu" icon={UtensilsCrossed}>
      {promotion.promotion_type === "ORDER_DISCOUNT" ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Berlaku untuk seluruh pesanan, tidak terikat menu tertentu.</p>
      ) : (
        <ul className="divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-5 py-3">
              <span
                className={cn(
                  "w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium ring-1 ring-inset",
                  item.item_role === "GET" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-stone-100 text-stone-700 ring-stone-200",
                )}
              >
                {roleLabels[item.item_role]}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-foreground">{item.menu?.name ?? `Menu #${item.menu_id}`}</p>
                <p className="text-xs text-muted-foreground">
                  {item.menu && (
                    <>
                      <span className="font-mono">{item.menu.code}</span> · {formatRupiah(item.menu.price)}
                    </>
                  )}
                  {item.menu && !item.menu.is_active && <span className="text-amber-700"> · menu nonaktif</span>}
                  {item.menu && item.menu.is_active && !item.menu.is_available && <span className="text-red-600"> · habis</span>}
                </p>
              </div>
              {promotion.promotion_type !== "DISCOUNT" && <span className="text-sm font-semibold text-foreground tabular-nums">× {item.quantity}</span>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function ConditionsCard({ promotion }: { promotion: Promotion }) {
  const categories = useMenuCategoryOptions()
  const conditions = promotion.conditions ?? []
  const describeValue = (type: string, value: string) => {
    if (type === "MINIMUM_ORDER_AMOUNT") {
      return formatRupiah(Number(value))
    }

    if (type === "MINIMUM_ITEM_QUANTITY") {
      return `${value} porsi`
    }

    if (type === "CATEGORY_REQUIRED") {
      return categories.items.find((category) => String(category.id) === value)?.name ?? `Kategori #${value}`
    }

    return `Menu #${value}`
  }

  return (
    <Card title="Syarat tambahan" icon={ListChecks}>
      {conditions.length === 0 && !promotion.minimum_purchase ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Tidak ada syarat tambahan.</p>
      ) : (
        <ul className="divide-y divide-border">
          {promotion.minimum_purchase !== null && (
            <li className="flex justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-muted-foreground">Minimal belanja</span>
              <span className="font-medium text-foreground">{formatRupiah(promotion.minimum_purchase)}</span>
            </li>
          )}
          {conditions.map((condition) => (
            <li key={condition.id} className="flex justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-muted-foreground">{conditionTypeDefinition(condition.condition_type).label}</span>
              <span className="font-medium text-foreground">{describeValue(condition.condition_type, condition.value)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function SchedulesCard({ promotion }: { promotion: Promotion }) {
  const schedules = [...(promotion.schedules ?? [])].sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time))

  return (
    <Card title="Jadwal mingguan" icon={CalendarClock}>
      {schedules.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">Berlaku sepanjang hari selama periode promosi.</p>
      ) : (
        <ul className="divide-y divide-border">
          {schedules.map((schedule) => (
            <li key={schedule.id} className="flex justify-between gap-3 px-5 py-3 text-sm">
              <span className="text-foreground">{weekdayLabel(schedule.day_of_week)}</span>
              <span className="font-medium text-foreground tabular-nums">
                {schedule.start_time} – {schedule.end_time}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function UsagesCard({ promotionId }: { promotionId: number }) {
  const [pagination, setPagination] = useState({ page: 1, per_page: DEFAULT_PER_PAGE })
  const load = useCallback((params: { page: number; per_page: number }, signal: AbortSignal) => promotionService.usages(promotionId, params.page, params.per_page, signal), [promotionId])
  const { status, data, error, isFetching } = usePaginatedResource(load, pagination)

  return (
    <Card title="Riwayat pemakaian" icon={History}>
      {status === "loading" ? (
        <div className="space-y-2 p-5">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10 rounded-lg" />
          ))}
        </div>
      ) : status === "error" ? (
        <p className="px-5 py-6 text-sm text-red-700">{error?.message ?? "Riwayat tidak dapat dimuat."}</p>
      ) : !data || data.items.length === 0 ? (
        <EmptyState icon={History} title="Belum pernah dipakai" description="Pemakaian tercatat saat transaksi kasir yang memakai promosi ini disimpan." className="py-12" />
      ) : (
        <>
          <div className={cn("overflow-x-auto", isFetching && "opacity-60")}>
            <Table className="min-w-[640px]">
              <TableHeader>
                <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                  <TableHead className={cn(headClassName, "pl-5")}>Waktu</TableHead>
                  <TableHead className={headClassName}>Transaksi</TableHead>
                  <TableHead className={headClassName}>Menu</TableHead>
                  <TableHead className={cn(headClassName, "text-right")}>Potongan</TableHead>
                  <TableHead className={cn(headClassName, "pr-5")}>Kasir</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((usage) => {
                  const date = formatTransactionDate(usage.used_at)

                  return (
                    <TableRow key={usage.id}>
                      <TableCell className="py-3 pl-5 whitespace-nowrap">{date ? `${date.date} ${date.time}` : "—"}</TableCell>
                      <TableCell className="py-3 font-mono text-xs">{usage.transaction_id ? `#${usage.transaction_id}` : "—"}</TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">
                        {(usage.details ?? []).map((detail) => `${detail.menu?.name ?? "Menu"} ×${detail.quantity}`).join(", ") || "Seluruh pesanan"}
                      </TableCell>
                      <TableCell className="py-3 text-right font-semibold text-emerald-700 tabular-nums">−{formatRupiah(usage.discount_amount)}</TableCell>
                      <TableCell className="py-3 pr-5 text-muted-foreground">{usage.recorded_by?.name ?? "—"}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
          <DataTablePagination
            meta={data.meta}
            itemLabel="pemakaian"
            disabled={isFetching}
            onPageChange={(page) => setPagination((current) => ({ ...current, page }))}
            onPerPageChange={(perPage) => setPagination({ page: 1, per_page: perPage })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        </>
      )}
    </Card>
  )
}

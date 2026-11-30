import { useCallback, type ReactNode } from "react"
import { Award, BadgeAlert, CircleAlert, Flame, ShoppingBag, TrendingDown, TrendingUp, TriangleAlert } from "lucide-react"
import { Link } from "react-router-dom"

import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { describePeriod } from "@/features/menu-costing/lib/report-period"
import { describeRecipeError, formatPercent, translateRecipeMessage } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { menuCostingService } from "@/services/menu-costing.service"
import type { MenuCostRow, MenuProfitabilityRow, MenuRanking, ReportPeriodQuery } from "@/types/menu-costing"

const RANKING_LIMIT = 5
const numberFormatter = new Intl.NumberFormat("id-ID")

/**
 * Menu performance of the period: best sellers, most profitable, highest food cost and lowest
 * margin (sales snapshots), plus today's menus without a recipe or with incomplete costs. Each
 * card is shown only with its permission; rankings by profit leave out menus with incomplete cost.
 */
export function MenuPerformance({ period }: { period: ReportPeriodQuery }) {
  const { can } = useAuth()
  const canProfitability = can("financial_menu_profitability.view")
  const canFoodCost = can("financial_food_cost.view")
  const canMenuCost = can("financial_menu_cost.view")
  const periodKey = JSON.stringify(period)

  return (
    <section aria-labelledby="menu-performance-title" className="space-y-3">
      <h2 id="menu-performance-title" className="text-lg font-semibold text-foreground">
        Analisis performa menu
      </h2>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {canProfitability && (
          <RankingCard key={`best-${periodKey}`} title="Paling laris" icon={ShoppingBag} periodKey={periodKey} kind="best-selling-menus" value={(row) => `${numberFormatter.format(row.quantity_sold)} porsi`} />
        )}
        {canProfitability && (
          <RankingCard key={`profit-${periodKey}`} title="Laba kotor tertinggi" icon={Award} periodKey={periodKey} kind="top-profitable-menus" value={(row) => (row.gross_profit !== null ? formatRupiah(row.gross_profit) : "—")} />
        )}
        {canFoodCost && (
          <RankingCard key={`food-${periodKey}`} title="Food cost tertinggi" icon={Flame} periodKey={periodKey} kind="highest-food-cost-menus" value={(row) => formatPercent(row.food_cost_percentage)} />
        )}
        {canProfitability && <LowMarginCard key={`low-${periodKey}`} periodKey={periodKey} />}
        {canMenuCost && <IncreasingCostCard key={`increase-${periodKey}`} periodKey={periodKey} />}
        {canMenuCost && <RecipeHealthCards />}
      </div>
    </section>
  )
}

function Card({ title, icon: Icon, hint, children }: { title: string; icon: typeof Award; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-soft">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-stone-400" aria-hidden="true" />
        {title}
      </h3>
      <div className="mt-3 flex-1">{children}</div>
      {hint && <p className="mt-3 text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function RankList({ rows, value }: { rows: MenuProfitabilityRow[]; value: (row: MenuProfitabilityRow) => string }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada penjualan dengan data yang cukup pada periode ini.</p>
  }

  return (
    <ol className="space-y-2">
      {rows.map((row, index) => (
        <li key={row.menu_id} className="flex items-center gap-3 text-sm">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-600 tabular-nums">{index + 1}</span>
          <span className="min-w-0 flex-1 truncate">{row.menu_name}</span>
          <span className="shrink-0 font-semibold tabular-nums">{value(row)}</span>
        </li>
      ))}
    </ol>
  )
}

function useRanking(load: (signal: AbortSignal) => Promise<MenuRanking>) {
  return useApiResource(load)
}

function RankingBody({ status, data, error, value }: { status: "loading" | "success" | "error"; data: MenuRanking | undefined; error: unknown; value: (row: MenuProfitabilityRow) => string }) {
  if (status === "loading") {
    return <Skeleton className="h-28 rounded-xl" />
  }

  if (!data) {
    return <p className="text-sm text-red-700">{describeRecipeError(error, "Data tidak dapat dimuat.")}</p>
  }

  return <RankList rows={data.rows} value={value} />
}

function RankingCard({ title, icon, periodKey, kind, value }: { title: string; icon: typeof Award; periodKey: string; kind: "best-selling-menus" | "top-profitable-menus" | "highest-food-cost-menus"; value: (row: MenuProfitabilityRow) => string }) {
  const load = useCallback((signal: AbortSignal) => menuCostingService.ranking(kind, JSON.parse(periodKey) as ReportPeriodQuery, RANKING_LIMIT, signal), [kind, periodKey])
  const { status, data, error } = useRanking(load)

  return (
    <Card title={title} icon={icon} hint={data && data.excluded_incomplete > 0 ? `${data.excluded_incomplete} menu tidak diikutkan karena biayanya belum lengkap.` : undefined}>
      <RankingBody status={status} data={data} error={error} value={value} />
    </Card>
  )
}

function LowMarginCard({ periodKey }: { periodKey: string }) {
  const load = useCallback((signal: AbortSignal) => menuCostingService.lowMargin(JSON.parse(periodKey) as ReportPeriodQuery, null, signal), [periodKey])
  const { status, data, error } = useRanking(load)

  return (
    <Card
      title={data?.minimum_margin !== undefined ? `Margin di bawah ${formatPercent(data.minimum_margin)}` : "Margin terendah"}
      icon={TrendingDown}
      hint={data && data.excluded_incomplete > 0 ? `${data.excluded_incomplete} menu tidak diikutkan karena biayanya belum lengkap.` : "Batas margin minimum diatur di server (konfigurasi akuntansi)."}
    >
      <RankingBody status={status} data={data ? { ...data, rows: data.rows.slice(0, RANKING_LIMIT) } : undefined} error={error} value={(row) => formatPercent(row.gross_margin_percentage)} />
      {data && data.rows.length > RANKING_LIMIT && <p className="mt-2 text-xs text-muted-foreground">+{data.rows.length - RANKING_LIMIT} menu lainnya</p>}
    </Card>
  )
}

/** Both statuses filtered by the server; meta.total is the full count, the rows are the first few. */
const loadRecipeHealth = async (signal: AbortSignal) => {
  const [without, incomplete] = await Promise.all(
    (["MISSING_RECIPE", "INCOMPLETE_COST"] as const).map((status) => menuCostingService.menuCost({ search: "", menu_category_id: null, cost_status: status, page: 1, per_page: RANKING_LIMIT }, signal)),
  )

  return { without, incomplete }
}

/** Today's recipe health (menu cost report): menus without a recipe, menus with incomplete cost. */
export function RecipeHealthCards() {
  const { status, data, error } = useApiResource(loadRecipeHealth)
  const without = data?.without.items ?? []
  const incomplete = data?.incomplete.items ?? []
  const withoutTotal = data?.without.meta.total ?? 0
  const incompleteTotal = data?.incomplete.meta.total ?? 0

  const body = (rows: MenuCostRow[], total: number, empty: string) => {
    if (status === "loading") {
      return <Skeleton className="h-28 rounded-xl" />
    }

    if (!data) {
      return <p className="text-sm text-red-700">{describeRecipeError(error, "Data tidak dapat dimuat.")}</p>
    }

    if (rows.length === 0) {
      return <p className="text-sm text-emerald-700">{empty}</p>
    }

    return (
      <ul className="space-y-1.5 text-sm">
        {rows.slice(0, RANKING_LIMIT).map((row) => (
          <li key={row.menu_id} className="min-w-0">
            <p className="truncate font-medium">{row.menu_name}</p>
            {row.cost_status === "INCOMPLETE_COST" && <p className="truncate text-xs text-muted-foreground">{row.warnings.map(translateRecipeMessage).join(" ")}</p>}
          </li>
        ))}
        {total > rows.length && <li className="text-xs text-muted-foreground">+{total - rows.length} menu lainnya</li>}
      </ul>
    )
  }

  const link = (
    <Link to="/menu-costs" className="font-medium text-brand-dark hover:underline">
      Lihat HPP menu
    </Link>
  )

  return (
    <>
      <Card title={`Menu tanpa resep${data ? ` (${withoutTotal})` : ""}`} icon={BadgeAlert} hint={link}>
        {body(without, withoutTotal, "Semua menu aktif sudah punya resep.")}
      </Card>
      <Card title={`Biaya belum lengkap${data ? ` (${incompleteTotal})` : ""}`} icon={incompleteTotal > 0 ? TriangleAlert : CircleAlert} hint={link}>
        {body(incomplete, incompleteTotal, "Semua resep aktif sudah punya harga bahan.")}
      </Card>
    </>
  )
}

/** Menus whose average HPP per portion rose against the previous period of the same length (COSTED sales only). */
export function IncreasingCostCard({ periodKey }: { periodKey: string }) {
  const load = useCallback((signal: AbortSignal) => menuCostingService.increasingCost(JSON.parse(periodKey) as ReportPeriodQuery, null, RANKING_LIMIT, signal), [periodKey])
  const { status, data, error } = useApiResource(load)

  return (
    <Card
      title="HPP naik"
      icon={TrendingUp}
      hint={data ? `Dibanding ${describePeriod(data.previous_period)}. Hanya menu yang terjual di kedua periode dengan HPP lengkap.` : undefined}
    >
      {status === "loading" ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : !data ? (
        <p className="text-sm text-red-700">{describeRecipeError(error, "Data tidak dapat dimuat.")}</p>
      ) : data.rows.length === 0 ? (
        <p className="text-sm text-emerald-700">Tidak ada menu dengan HPP per porsi yang naik.</p>
      ) : (
        <ol className="space-y-2">
          {data.rows.map((row) => (
            <li key={row.menu_id} className="flex items-center gap-3 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block truncate">{row.menu_name}</span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {formatRupiah(row.previous_hpp_per_unit)} → {formatRupiah(row.current_hpp_per_unit)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-red-700 tabular-nums">+{formatPercent(row.increase_percentage)}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

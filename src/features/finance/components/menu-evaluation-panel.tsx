import type { ReactNode } from "react"
import { ArrowRight, ArrowUpRight, Award, BadgeAlert, Flame, ShoppingBag, TrendingDown, TriangleAlert } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { formatPercent } from "@/features/recipes/lib/recipe-labels"
import { formatRupiah } from "@/lib/currency"
import type { MenuEvaluation } from "@/types/menu-costing"

const numberFormatter = new Intl.NumberFormat("id-ID")

/**
 * Month-to-date menu evaluation from GET /v1/financial/dashboard (menu_evaluation): sales cost
 * snapshots for the rankings and today's recipes for the recipe health. Figures are the
 * server's; menus with incomplete costs are left out of the profit and food cost rankings.
 */
export function MenuEvaluationPanel({ evaluation }: { evaluation: MenuEvaluation }) {
  const { can } = useAuth()

  return (
    <section aria-labelledby="menu-evaluation-title" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="menu-evaluation-title" className="text-lg font-semibold text-foreground">
            Evaluasi menu bulan ini
          </h2>
          <p className="text-sm text-muted-foreground">
            {numberFormatter.format(evaluation.total_menus_sold)} porsi terjual · food cost rata-rata {formatPercent(evaluation.average_food_cost_percentage)} · margin rata-rata {formatPercent(evaluation.average_gross_margin_percentage)}
          </p>
        </div>
        {can("financial_menu_profitability.view") && (
          <Button asChild variant="outline" className="h-10 gap-1.5 rounded-xl px-3">
            <Link to="/menu-profitability">
              Profitabilitas menu
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Highlight icon={ShoppingBag} label="Paling laris" name={evaluation.best_selling_menu?.menu_name} value={evaluation.best_selling_menu ? `${numberFormatter.format(evaluation.best_selling_menu.quantity_sold)} porsi` : null} />
        <Highlight icon={Award} label="Laba kotor tertinggi" name={evaluation.most_profitable_menu?.menu_name} value={evaluation.most_profitable_menu && evaluation.most_profitable_menu.gross_profit !== null ? formatRupiah(evaluation.most_profitable_menu.gross_profit) : null} />
        <Highlight icon={Flame} label="Food cost tertinggi" name={evaluation.highest_food_cost_menu?.menu_name} value={evaluation.highest_food_cost_menu ? formatPercent(evaluation.highest_food_cost_menu.food_cost_percentage) : null} />
        <Highlight icon={TrendingDown} label="Margin terendah" name={evaluation.lowest_margin_menu?.menu_name} value={evaluation.lowest_margin_menu ? formatPercent(evaluation.lowest_margin_menu.gross_margin_percentage) : null} />
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Notice
          icon={BadgeAlert}
          tone={evaluation.menus_without_recipe.count > 0 ? "danger" : "ok"}
          title={`${evaluation.menus_without_recipe.count} menu tanpa resep`}
          detail={evaluation.menus_without_recipe.menus.slice(0, 3).map((menu) => menu.menu_name).join(", ") || "Semua menu aktif sudah punya resep."}
        />
        <Notice
          icon={TriangleAlert}
          tone={evaluation.menus_with_incomplete_recipe.count > 0 ? "warning" : "ok"}
          title={`${evaluation.menus_with_incomplete_recipe.count} resep biayanya belum lengkap`}
          detail={evaluation.menus_with_incomplete_recipe.menus.slice(0, 3).map((menu) => menu.menu_name).join(", ") || "Semua bahan resep aktif sudah punya harga modal."}
        />
        <Notice
          icon={ArrowUpRight}
          tone={evaluation.largest_ingredient_cost_increase ? "warning" : "ok"}
          title={evaluation.largest_ingredient_cost_increase ? `Harga ${evaluation.largest_ingredient_cost_increase.product_name} naik ${formatPercent(evaluation.largest_ingredient_cost_increase.cost_change_percentage)}` : "Tidak ada kenaikan harga bahan"}
          detail={
            evaluation.largest_ingredient_cost_increase
              ? `Kenaikan terbesar bulan ini, kini ${formatRupiah(evaluation.largest_ingredient_cost_increase.current_average_cost)} per ${evaluation.largest_ingredient_cost_increase.unit}.`
              : `Nilai bahan terpakai ${formatRupiah(evaluation.total_ingredient_cost)}.`
          }
        />
      </div>
      {evaluation.menus_with_incomplete_cost_sales > 0 && (
        <p className="text-xs text-amber-800">{evaluation.menus_with_incomplete_cost_sales} menu punya penjualan tanpa HPP bulan ini, jadi tidak diikutkan dalam peringkat laba dan food cost.</p>
      )}
    </section>
  )
}

function Highlight({ icon: Icon, label, name, value }: { icon: typeof Award; label: string; name: string | undefined; value: string | null }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 text-stone-400" aria-hidden="true" />
        {label}
      </p>
      {name ? (
        <>
          <p className="mt-1.5 truncate font-semibold text-foreground" title={name}>
            {name}
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">{value ?? "—"}</p>
        </>
      ) : (
        <p className="mt-1.5 text-sm text-muted-foreground">Belum ada data</p>
      )}
    </div>
  )
}

function Notice({ icon: Icon, tone, title, detail }: { icon: typeof Award; tone: "ok" | "warning" | "danger"; title: string; detail: ReactNode }) {
  const toneClassName = tone === "danger" ? "border-red-200 bg-red-50/60 text-red-900" : tone === "warning" ? "border-amber-200 bg-amber-50/60 text-amber-900" : "border-border bg-card text-foreground"

  return (
    <div className={`flex min-w-0 gap-2.5 rounded-2xl border p-4 ${toneClassName}`}>
      <Icon className="mt-0.5 size-4 shrink-0 opacity-70" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 line-clamp-2 text-xs opacity-80">{detail}</p>
      </div>
    </div>
  )
}

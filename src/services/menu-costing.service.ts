import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult, PaginationMeta } from "@/types/api"
import type {
  IncreasingCostReport,
  IngredientConsumptionRow,
  IngredientCostRow,
  IngredientReportParams,
  MenuCostParams,
  MenuCostRow,
  MenuProfitabilityParams,
  MenuProfitabilityRow,
  MenuProfitabilityTotals,
  MenuRanking,
  ReportPeriod,
  ReportPeriodQuery,
} from "@/types/menu-costing"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

/** Drops empty values. */
function query(params: object): Record<string, string | number> {
  const result: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") {
      result[key] = value as string | number
    }
  }

  return result
}

export interface MenuCostPage extends PaginatedResult<MenuCostRow> {
  asOf: string
}

export interface PeriodPage<TItem> extends PaginatedResult<TItem> {
  period: ReportPeriod
}

export interface MenuProfitabilityPage extends PeriodPage<MenuProfitabilityRow> {
  totals: MenuProfitabilityTotals
}

type MetaWith<TExtra> = PaginationMeta & TExtra

async function page<TItem, TExtra>(url: string, params: object, signal?: AbortSignal) {
  const response = await api.get<ApiPaginatedResponse<TItem> & { meta: MetaWith<TExtra> }>(url, { ...requestOptions, signal, params: query(params) })

  return { items: response.data.data, meta: response.data.meta }
}

export type RankingKind = "best-selling-menus" | "top-profitable-menus" | "highest-food-cost-menus"

/**
 * Menu and ingredient evaluation. Every figure is computed by the backend:
 *  - menu cost (financial_menu_cost.view): today's recipe at today's average costs;
 *  - menu profitability and rankings (financial_menu_profitability.view, highest food cost
 *    needs financial_food_cost.view): sales history with the cost snapshots of each sale;
 *  - ingredient consumption (inventory_consumption.view) and cost analysis
 *    (financial_ingredient_cost.view): from the stock ledger and cost history.
 */
export const menuCostingService = {
  async menuCost(params: MenuCostParams, signal?: AbortSignal): Promise<MenuCostPage> {
    const { items, meta } = await page<MenuCostRow, { as_of: string }>("/v1/financial/reports/menu-cost", params, signal)

    return { items, meta, asOf: meta.as_of }
  },

  async profitability(params: MenuProfitabilityParams, signal?: AbortSignal): Promise<MenuProfitabilityPage> {
    const { items, meta } = await page<MenuProfitabilityRow, { period: ReportPeriod; totals: MenuProfitabilityTotals }>("/v1/financial/reports/menu-profitability", params, signal)

    return { items, meta, period: meta.period, totals: meta.totals }
  },

  async ranking(kind: RankingKind, period: ReportPeriodQuery, limit: number, signal?: AbortSignal): Promise<MenuRanking> {
    return (await api.get<ApiSuccessResponse<MenuRanking>>(`/v1/financial/reports/${kind}`, { ...requestOptions, signal, params: query({ ...period, limit }) })).data.data
  },

  /** Menus with complete costs whose gross margin is below `minimumMargin` % (server default when null). */
  async lowMargin(period: ReportPeriodQuery, minimumMargin: number | null, signal?: AbortSignal): Promise<MenuRanking> {
    return (await api.get<ApiSuccessResponse<MenuRanking>>("/v1/financial/reports/low-margin-menus", { ...requestOptions, signal, params: query({ ...period, minimum_margin: minimumMargin }) })).data.data
  },

  /** Menus whose average HPP per portion rose against the previous period (financial_menu_cost.view). */
  async increasingCost(period: ReportPeriodQuery, minimumIncrease: number | null, limit: number, signal?: AbortSignal): Promise<IncreasingCostReport> {
    return (await api.get<ApiSuccessResponse<IncreasingCostReport>>("/v1/financial/reports/increasing-cost-menus", { ...requestOptions, signal, params: query({ ...period, minimum_increase: minimumIncrease, limit }) })).data.data
  },

  async ingredientConsumption(params: IngredientReportParams, signal?: AbortSignal): Promise<PeriodPage<IngredientConsumptionRow>> {
    const { items, meta } = await page<IngredientConsumptionRow, { period: ReportPeriod }>("/v1/inventory/reports/ingredient-consumption", params, signal)

    return { items, meta, period: meta.period }
  },

  async ingredientCosts(params: IngredientReportParams, signal?: AbortSignal): Promise<PeriodPage<IngredientCostRow>> {
    const { items, meta } = await page<IngredientCostRow, { period: ReportPeriod }>("/v1/inventory/reports/ingredient-cost-analysis", params, signal)

    return { items, meta, period: meta.period }
  },
}

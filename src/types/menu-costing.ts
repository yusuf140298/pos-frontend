/** Report period of the menu / ingredient reports (FinancialPeriodRequest). Dates are Y-m-d. */
export interface ReportPeriodQuery {
  start_date?: string
  end_date?: string
  month?: string
}

export interface ReportPeriod {
  from: string
  to: string
}

/** MenuCostReportService cost_status. */
export type MenuCostStatus = "COSTED" | "INCOMPLETE_COST" | "MISSING_RECIPE"

/** One menu of GET /v1/financial/reports/menu-cost: today's recipe at today's average costs. */
export interface MenuCostRow {
  menu_id: number
  menu_name: string
  category_name: string | null
  selling_price: number
  recipe: { id: number; recipe_code: string; version: number } | null
  cost_status: MenuCostStatus
  cost_per_portion: number | null
  known_cost_per_portion?: number
  food_cost_percentage: number | null
  gross_profit_per_portion: number | null
  gross_margin_percentage: number | null
  last_cost_update: string | null
  warnings: string[]
}

export interface MenuCostParams {
  search: string
  menu_category_id: number | null
  /** Server-side filter; meta.total counts the filtered menus. */
  cost_status?: MenuCostStatus | null
  page: number
  per_page: number
}

/** One menu of GET /v1/financial/reports/menu-profitability (sales history snapshots). */
export interface MenuProfitabilityRow {
  menu_id: number
  menu_name: string
  category_name: string | null
  current_price: number
  quantity_sold: number
  gross_sales: number
  discount_amount: number
  net_revenue: number
  total_cogs: number
  /** False when some sold portions have no cost (no recipe / ingredient without cost). */
  cost_complete: boolean
  uncosted_quantity: number
  /** total_cogs / quantity_sold from the sales snapshots; null when the cost is incomplete. */
  hpp_per_unit?: number | null
  gross_profit: number | null
  food_cost_percentage: number | null
  gross_margin_percentage: number | null
}

export type MenuProfitabilitySortBy =
  | "menu_name"
  | "quantity_sold"
  | "gross_sales"
  | "net_revenue"
  | "total_cogs"
  | "gross_profit"
  | "food_cost_percentage"
  | "gross_margin_percentage"

export interface MenuProfitabilityParams extends ReportPeriodQuery {
  menu_category_id: number | null
  menu_id: number | null
  sort_by: MenuProfitabilitySortBy
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

export interface MenuProfitabilityTotals {
  quantity_sold: number
  gross_sales: number
  net_revenue: number
  total_cogs: number
  average_food_cost_percentage: number | null
  average_gross_margin_percentage: number | null
  menus_with_incomplete_cost: number
}

export interface MenuRanking {
  rows: MenuProfitabilityRow[]
  /** Menus left out because their cost is incomplete (profit / food cost rankings). */
  excluded_incomplete: number
  period: ReportPeriod
  minimum_margin?: number
  sorted_by?: string
}

/** GET /v1/financial/reports/increasing-cost-menus: average HPP per portion vs the previous period of the same length (COSTED sales only). */
export interface IncreasingCostReport {
  rows: Array<{
    menu_id: number
    menu_name: string
    previous_hpp_per_unit: number
    current_hpp_per_unit: number
    increase_amount: number
    increase_percentage: number
    current_quantity: number
    previous_quantity: number
  }>
  previous_period: ReportPeriod
  minimum_increase_percentage: number
  period: ReportPeriod
}

/** One ingredient of GET /v1/inventory/reports/ingredient-consumption (stock ledger). */
export interface IngredientConsumptionRow {
  product_id: number
  product_code: string
  product_name: string
  unit: string
  sales_quantity: number
  consumption_quantity: number
  returned_quantity: number
  total_quantity: number
  total_cost: number
  /** False when some movements had no cost. */
  cost_complete: boolean
  menus_count: number
  period: ReportPeriod
}

/** One ingredient of GET /v1/inventory/reports/ingredient-cost-analysis. */
export interface IngredientCostRow {
  product_id: number
  product_code: string
  product_name: string
  unit: string
  /** Average cost before the period; null when there was none. */
  previous_average_cost: number | null
  current_average_cost: number
  cost_change: number | null
  cost_change_percentage: number | null
  last_changed_at: string | null
  /** Costed purchases of the period, oldest first. */
  purchases: Array<{ transaction_number: string; transaction_date: string; supplier_name: string | null; quantity: number; unit_cost: number; total_cost: number }>
  period: ReportPeriod
}

export interface IngredientReportParams extends ReportPeriodQuery {
  product_id: number | null
  category_id: number | null
  page: number
  per_page: number
}

/** menu_evaluation of GET /v1/financial/dashboard (month to date). */
export interface MenuEvaluation {
  period: ReportPeriod
  total_menus_sold: number
  total_ingredient_cost: number
  total_cogs: number
  average_food_cost_percentage: number | null
  average_gross_margin_percentage: number | null
  best_selling_menu: MenuProfitabilityRow | null
  most_profitable_menu: MenuProfitabilityRow | null
  highest_food_cost_menu: MenuProfitabilityRow | null
  lowest_margin_menu: MenuProfitabilityRow | null
  largest_ingredient_cost_increase: IngredientCostRow | null
  menus_without_recipe: { count: number; menus: Array<{ menu_id: number; menu_name: string; warnings: string[] }> }
  menus_with_incomplete_recipe: { count: number; menus: Array<{ menu_id: number; menu_name: string; warnings: string[] }> }
  menus_with_incomplete_cost_sales: number
}

/** App\Enums\RecipeStatus. A version used by sales / consumptions is locked (never edited again). */
export type RecipeStatus = "DRAFT" | "ACTIVE" | "INACTIVE" | "ARCHIVED"

export interface RecipeItem {
  id: number
  product: {
    id: number
    code?: string
    name?: string
    stock_unit?: string | null
    is_active?: boolean
    /** Moving average cost per stock unit; null while the product has no cost yet. */
    average_cost?: number | null
  }
  quantity: number
  unit: { id: number; name?: string; abbreviation?: string }
  preparation_loss_percentage: number
  notes: string | null
}

/** A recipe version (MenuRecipeResource). `items` and `locked` only on the detail. */
export interface Recipe {
  id: number
  recipe_code: string
  name: string
  description: string | null
  menu?: { id: number; code: string; name: string; price: number }
  version: number
  status: RecipeStatus
  effective_date: string | null
  expired_date: string | null
  yield_quantity: number
  yield_unit?: { id: number; name: string } | null
  locked?: boolean
  items_count?: number
  items?: RecipeItem[]
  notes: string | null
  created_by: number | null
  created_at: string | null
  updated_at: string | null
}

export type RecipeSortBy = "recipe_code" | "name" | "version" | "status" | "effective_date" | "created_at"

/** GET /v1/inventory/recipes query (RecipeRequest). Empty values are omitted. */
export interface RecipeListParams {
  search: string
  menu_id: number | null
  status: RecipeStatus | null
  sort_by: RecipeSortBy
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** One ingredient as sent to the API. Quantities are decimal strings with ".". */
export interface RecipeItemPayload {
  product_id: number
  quantity: string
  unit_id: number | null
  preparation_loss_percentage: string | null
  notes: string | null
}

export interface RecipePayload {
  name: string | null
  description: string | null
  yield_quantity: string
  yield_unit_id: number | null
  notes: string | null
  items: RecipeItemPayload[]
}

export interface RecipeCreatePayload extends RecipePayload {
  menu_id: number
}

/** One ingredient row of a cost calculation (RecipeCostCalculationService::summarize). */
export interface RecipeCostRow {
  product_id: number
  product_code: string | null
  product_name: string | null
  recipe_quantity: number
  recipe_unit_id: number
  recipe_unit: string | null
  preparation_loss_percentage: number
  /** In the recipe unit, for the requested portions (loss included). */
  required_quantity: number
  stock_unit_id: number | null
  stock_unit: string | null
  quantity_per_portion: number | null
  /** In the stock unit, for the requested portions; null without a unit conversion. */
  required_stock_quantity: number | null
  unit_cost: number | null
  unit_cost_per_recipe_unit: number | null
  cost_per_portion: number | null
  total_cost: number | null
  warnings: string[]
}

/** GET /recipes/{id}/cost and POST /recipes/calculate. Totals are null when a cost is missing. */
export interface RecipeCost {
  recipe?: { id: number; recipe_code: string; version: number; status: RecipeStatus; yield_quantity: number }
  simulation?: true
  menu_id: number
  menu_name: string
  quantity: number
  complete: boolean
  cost_per_unit: number | null
  total_cost: number | null
  /** Sum of the ingredients whose cost is known (a lower bound when incomplete). */
  known_cost_per_unit: number
  selling_price: number
  food_cost_percentage: number | null
  gross_profit_per_unit: number | null
  gross_margin_percentage: number | null
  items: RecipeCostRow[]
  warnings: string[]
}

export interface RecipeCalculatePayload {
  menu_id: number
  quantity: string
  yield_quantity: string
  items: RecipeItemPayload[]
}

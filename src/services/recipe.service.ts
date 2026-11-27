import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Recipe, RecipeCalculatePayload, RecipeCost, RecipeCreatePayload, RecipeListParams, RecipePayload } from "@/types/recipe"

const RECIPES = "/v1/inventory/recipes"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

function listQuery(params: RecipeListParams): Record<string, string | number> {
  const search = params.search.trim()

  return {
    page: params.page,
    per_page: params.per_page,
    sort_by: params.sort_by,
    sort_direction: params.sort_direction,
    ...(search !== "" && { search }),
    ...(params.menu_id !== null && { menu_id: params.menu_id }),
    ...(params.status !== null && { status: params.status }),
  }
}

const data = <T>(response: { data: ApiSuccessResponse<T> }) => response.data.data

/**
 * Recipes / bill of materials (RecipeController), permissions inventory_recipes.*. A version
 * used by sales or consumptions is locked: the API refuses changes (409) and a new version is
 * created instead. Cost and calculate never change stock, valuation or journals.
 */
export const recipeService = {
  async list(params: RecipeListParams, signal?: AbortSignal): Promise<PaginatedResult<Recipe>> {
    const response = await api.get<ApiPaginatedResponse<Recipe>>(RECIPES, { ...requestOptions, signal, params: listQuery(params) })

    return { items: response.data.data, meta: response.data.meta }
  },

  get: async (id: number, signal?: AbortSignal) => data(await api.get<ApiSuccessResponse<Recipe>>(`${RECIPES}/${id}`, { ...requestOptions, signal })),

  /** Creates a DRAFT version (number assigned by the server). */
  create: async (payload: RecipeCreatePayload) => data(await api.post<ApiSuccessResponse<Recipe>>(RECIPES, payload, requestOptions)),

  /** New DRAFT version copying the ingredients of another version of the same menu. */
  copy: async (menuId: number, sourceRecipeId: number) =>
    data(await api.post<ApiSuccessResponse<Recipe>>(RECIPES, { menu_id: menuId, copy_from_recipe_id: sourceRecipeId }, requestOptions)),

  /** Header and the whole ingredient list of an unlocked version. */
  update: async (id: number, payload: RecipePayload) => data(await api.put<ApiSuccessResponse<Recipe>>(`${RECIPES}/${id}`, payload, requestOptions)),

  /** "deleted" for unused versions; "archived" when sales or consumptions used it. */
  remove: async (id: number) => data(await api.delete<ApiSuccessResponse<{ id: number; result: "deleted" | "archived" }>>(`${RECIPES}/${id}`, requestOptions)),

  activate: async (id: number, effectiveDate: string | null, expiredDate: string | null) =>
    data(await api.post<ApiSuccessResponse<Recipe>>(`${RECIPES}/${id}/activate`, { effective_date: effectiveDate, expired_date: expiredDate }, requestOptions)),

  deactivate: async (id: number) => data(await api.post<ApiSuccessResponse<Recipe>>(`${RECIPES}/${id}/deactivate`, {}, requestOptions)),

  /** Every version of the recipe's menu, newest first. */
  versions: async (id: number, signal?: AbortSignal) => data(await api.get<ApiSuccessResponse<Recipe[]>>(`${RECIPES}/${id}/versions`, { ...requestOptions, signal })),

  /** Cost at today's average costs for `quantity` portions (inventory_recipes.view_cost). */
  cost: async (id: number, quantity: string, signal?: AbortSignal) =>
    data(await api.get<ApiSuccessResponse<RecipeCost>>(`${RECIPES}/${id}/cost`, { ...requestOptions, signal, params: { quantity } })),

  /** Simulation of unsaved ingredients (inventory_recipes.calculate). Nothing is saved. */
  calculate: async (payload: RecipeCalculatePayload, signal?: AbortSignal) =>
    data(await api.post<ApiSuccessResponse<RecipeCost>>(`${RECIPES}/calculate`, payload, { ...requestOptions, signal })),
}

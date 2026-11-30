import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Category, InventoryType, ProductReferenceListParams, Unit } from "@/types/product"

export interface ProductReferenceService<TRecord, TPayload> {
  list: (params: ProductReferenceListParams, signal?: AbortSignal) => Promise<PaginatedResult<TRecord>>
  create: (payload: TPayload) => Promise<TRecord>
  update: (id: number, payload: Partial<TPayload>) => Promise<TRecord>
  /** Rejects with status 409 while a product still uses the record. */
  remove: (id: number) => Promise<void>
}

/**
 * CRUD client for the product reference data (categories, units). Callers show their own
 * error messages, so the global 403 toast is skipped.
 */
export function createProductReferenceService<TRecord, TPayload>(endpoint: string): ProductReferenceService<TRecord, TPayload> {
  const requestOptions = { skipErrorToast: true } as const

  return {
    async list(params, signal) {
      const search = params.search.trim()

      const response = await api.get<ApiPaginatedResponse<TRecord>>(endpoint, {
        ...requestOptions,
        signal,
        params: {
          page: params.page,
          per_page: params.per_page,
          sort_by: params.sort_by,
          sort_direction: params.sort_direction,
          ...(search !== "" && { search }),
          ...(params.is_active !== null && { is_active: params.is_active ? 1 : 0 }),
          ...(params.inventory_type && { inventory_type: params.inventory_type }),
          ...(params.item_type && { item_type: params.item_type }),
        },
      })

      return { items: response.data.data, meta: response.data.meta }
    },

    async create(payload) {
      const response = await api.post<ApiSuccessResponse<TRecord>>(endpoint, payload, requestOptions)

      return response.data.data
    },

    async update(id, payload) {
      const response = await api.put<ApiSuccessResponse<TRecord>>(`${endpoint}/${id}`, payload, requestOptions)

      return response.data.data
    },

    async remove(id) {
      await api.delete(`${endpoint}/${id}`, requestOptions)
    },
  }
}

export interface CategoryPayload {
  name: string
  code: string
  inventory_type: InventoryType
  description: string | null
  is_active: boolean
}

export interface UnitPayload {
  name: string
  abbreviation: string
  description: string | null
  is_active: boolean
}

/** Needs categories.view / create / update / delete. */
export const categoryService = createProductReferenceService<Category, CategoryPayload>("/v1/master/categories")

/** Needs units.view / create / update / delete. */
export const unitService = createProductReferenceService<Unit, UnitPayload>("/v1/master/units")

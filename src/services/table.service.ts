import { api } from "@/services/api"
import { createProductReferenceService } from "@/services/product-reference.service"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { DiningTable, DiningTableListParams, DiningTablePayload, TableArea, TableAreaPayload } from "@/types/table"

const TABLES_ENDPOINT = "/v1/master/tables"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

/** Needs table_areas.view / create / update / delete. Delete answers 409 while the area has tables. */
export const tableAreaService = createProductReferenceService<TableArea, TableAreaPayload>("/v1/master/table-areas")

/**
 * Dining tables (TableController). Needs tables.view / create / update / delete. Create and
 * update answer 422 when the number is taken in the area or the area is inactive; delete
 * answers 409 while another module (e.g. table sessions) references the table.
 */
export const tableService = {
  async list(params: DiningTableListParams, signal?: AbortSignal): Promise<PaginatedResult<DiningTable>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<DiningTable>>(TABLES_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.table_area_id !== null && { table_area_id: params.table_area_id }),
        ...(params.is_active !== null && { is_active: params.is_active ? 1 : 0 }),
        ...(params.min_capacity !== null && { min_capacity: params.min_capacity }),
        ...(params.max_capacity !== null && { max_capacity: params.max_capacity }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async create(payload: DiningTablePayload): Promise<DiningTable> {
    const response = await api.post<ApiSuccessResponse<DiningTable>>(TABLES_ENDPOINT, payload, requestOptions)

    return response.data.data
  },

  async update(id: number, payload: Partial<DiningTablePayload>): Promise<DiningTable> {
    const response = await api.put<ApiSuccessResponse<DiningTable>>(`${TABLES_ENDPOINT}/${id}`, payload, requestOptions)

    return response.data.data
  },

  async remove(id: number): Promise<void> {
    await api.delete(`${TABLES_ENDPOINT}/${id}`, requestOptions)
  },
}

import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type {
  SimpleMasterDataListParams,
  SimpleMasterDataPayload,
  SimpleMasterDataRecord,
} from "@/types/simple-master-data"

export interface SimpleMasterDataService {
  list: (params: SimpleMasterDataListParams, signal?: AbortSignal) => Promise<PaginatedResult<SimpleMasterDataRecord>>
  create: (payload: SimpleMasterDataPayload) => Promise<SimpleMasterDataRecord>
  update: (id: number, payload: Partial<SimpleMasterDataPayload>) => Promise<SimpleMasterDataRecord>
  /** Rejects with status 409 while the record is still assigned to an employee. */
  remove: (id: number) => Promise<void>
}

/**
 * CRUD client for a Laravel apiResource of simple master data, e.g. "/v1/master/positions".
 * Callers show their own error messages, so the global 403 toast is skipped.
 */
export function createSimpleMasterDataService(endpoint: string): SimpleMasterDataService {
  const requestOptions = { skipErrorToast: true } as const

  return {
    async list(params, signal) {
      const search = params.search.trim()

      const response = await api.get<ApiPaginatedResponse<SimpleMasterDataRecord>>(endpoint, {
        ...requestOptions,
        signal,
        params: {
          page: params.page,
          per_page: params.per_page,
          ...(search !== "" && { search }),
          ...(params.status && { status: params.status }),
        },
      })

      return { items: response.data.data, meta: response.data.meta }
    },

    async create(payload) {
      const response = await api.post<ApiSuccessResponse<SimpleMasterDataRecord>>(endpoint, payload, requestOptions)

      return response.data.data
    },

    async update(id, payload) {
      const response = await api.put<ApiSuccessResponse<SimpleMasterDataRecord>>(`${endpoint}/${id}`, payload, requestOptions)

      return response.data.data
    },

    async remove(id) {
      await api.delete(`${endpoint}/${id}`, requestOptions)
    },
  }
}

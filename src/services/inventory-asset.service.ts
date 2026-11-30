import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { AssetDisposePayload, AssetListParams, AssetMaintenancePayload, AssetPayload, AssetRegisterSummary, InventoryAsset } from "@/types/asset"

const ASSETS = "/v1/inventory/assets"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

/** Drops empty values; booleans become 1 / 0. */
function query(params: Partial<AssetListParams>): Record<string, string | number> {
  const result: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || (typeof value === "string" && value.trim() === "")) {
      continue
    }

    result[key] = typeof value === "boolean" ? (value ? 1 : 0) : typeof value === "string" ? value.trim() : value
  }

  return result
}

const data = <T>(response: { data: ApiSuccessResponse<T> }) => response.data.data

/**
 * Inventory asset register (InventoryAssetController), permissions inventory_assets.*. The
 * register never creates stock movements or journals; disposal is final (409 afterwards) and
 * only a registration without history can be deleted.
 */
export const inventoryAssetService = {
  async list(params: AssetListParams, signal?: AbortSignal): Promise<PaginatedResult<InventoryAsset>> {
    const response = await api.get<ApiPaginatedResponse<InventoryAsset>>(ASSETS, { ...requestOptions, signal, params: query(params) })

    return { items: response.data.data, meta: response.data.meta }
  },

  /** Totals by condition, location and item; accepts the list filters (paging is ignored). */
  register: async (params: Partial<AssetListParams>, signal?: AbortSignal) =>
    data(await api.get<ApiSuccessResponse<AssetRegisterSummary>>(`${ASSETS}/register`, { ...requestOptions, signal, params: query({ ...params, page: undefined, per_page: undefined, sort_by: undefined, sort_direction: undefined }) })),

  get: async (id: number, signal?: AbortSignal) => data(await api.get<ApiSuccessResponse<InventoryAsset>>(`${ASSETS}/${id}`, { ...requestOptions, signal })),

  create: async (payload: AssetPayload) => data(await api.post<ApiSuccessResponse<InventoryAsset>>(ASSETS, payload, requestOptions)),

  /** Location and condition changes are logged separately; log_notes is the reason. */
  update: async (id: number, payload: Partial<AssetPayload>) => data(await api.patch<ApiSuccessResponse<InventoryAsset>>(`${ASSETS}/${id}`, payload, requestOptions)),

  /** Only a registration whose single log is REGISTERED (409 otherwise: dispose it instead). */
  remove: async (id: number) => {
    await api.delete(`${ASSETS}/${id}`, requestOptions)
  },

  maintenance: async (id: number, payload: AssetMaintenancePayload) => data(await api.post<ApiSuccessResponse<InventoryAsset>>(`${ASSETS}/${id}/maintenance`, payload, requestOptions)),

  dispose: async (id: number, payload: AssetDisposePayload) => data(await api.post<ApiSuccessResponse<InventoryAsset>>(`${ASSETS}/${id}/dispose`, payload, requestOptions)),
}

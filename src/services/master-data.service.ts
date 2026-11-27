import { api } from "@/services/api"
import type { ApiPaginatedResponse } from "@/types/api"

/** Master data list endpoints under /v1/master (Laravel apiResource routes). */
export type MasterDataResource = "employees" | "users" | "roles" | "positions" | "job-titles"

export const masterDataService = {
  /**
   * Total number of records, read from the pagination meta of a one-item page.
   * Callers show their own error state, so the global 403 toast is skipped.
   */
  async countRecords(resource: MasterDataResource, signal?: AbortSignal): Promise<number> {
    const response = await api.get<ApiPaginatedResponse>(`/v1/master/${resource}`, {
      params: { per_page: 1 },
      skipErrorToast: true,
      signal,
    })

    return response.data.meta.total
  },
}

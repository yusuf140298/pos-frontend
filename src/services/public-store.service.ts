import { api } from "@/services/api"
import type { ApiSuccessResponse } from "@/types/api"

/** GET /v1/public/store (App\Http\Resources\V1\PublicStoreResource): safe to show without signing in. */
export interface PublicStore {
  store_name: string
  store_logo_url: string | null
  store_address: string | null
  store_phone: string | null
}

export const publicStoreService = {
  async getPublicStore(signal?: AbortSignal): Promise<PublicStore> {
    const response = await api.get<ApiSuccessResponse<PublicStore>>("/v1/public/store", {
      signal,
      // Public endpoint: never treat a failure as a session problem.
      skipAuthHandling: true,
      skipErrorToast: true,
    })

    return response.data.data
  },
}

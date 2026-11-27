import { api } from "@/services/api"
import type { ApiSuccessResponse } from "@/types/api"
import type { StoreSettings, UpdateStoreSettingsPayload } from "@/types/store-settings"

const STORE_SETTINGS_ENDPOINTS = {
  settings: "/v1/settings/store",
  logo: "/v1/settings/store/logo",
} as const

/**
 * Store settings API (Laravel StoreSettingController / StoreLogoController).
 * Requires the "settings.view" permission to read and "settings.update" to change.
 * Callers show their own error messages, so the global 403 toast is skipped.
 */
const requestOptions = { skipErrorToast: true } as const

export const storeSettingsService = {
  async getStoreSettings(signal?: AbortSignal): Promise<StoreSettings> {
    const response = await api.get<ApiSuccessResponse<StoreSettings>>(STORE_SETTINGS_ENDPOINTS.settings, { ...requestOptions, signal })

    return response.data.data
  },

  async updateStoreSettings(payload: UpdateStoreSettingsPayload): Promise<StoreSettings> {
    const response = await api.put<ApiSuccessResponse<StoreSettings>>(STORE_SETTINGS_ENDPOINTS.settings, payload, requestOptions)

    return response.data.data
  },

  /**
   * Sends the file as multipart/form-data in the "logo" field. The Content-Type header
   * (with its boundary) is set by the browser because the body is FormData.
   */
  async uploadStoreLogo(file: File): Promise<StoreSettings> {
    const formData = new FormData()
    formData.append("logo", file)

    const response = await api.post<ApiSuccessResponse<StoreSettings>>(STORE_SETTINGS_ENDPOINTS.logo, formData, {
      ...requestOptions,
      // Uploads can take longer than regular JSON requests on slow connections.
      timeout: 60_000,
    })

    return response.data.data
  },

  async deleteStoreLogo(): Promise<StoreSettings> {
    const response = await api.delete<ApiSuccessResponse<StoreSettings>>(STORE_SETTINGS_ENDPOINTS.logo, requestOptions)

    return response.data.data
  },
}

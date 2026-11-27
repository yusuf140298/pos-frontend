import { api } from "@/services/api"
import { isApiError, type ApiSuccessResponse } from "@/types/api"
import type { PaymentSettings } from "@/types/payment-settings"

const PAYMENT_SETTINGS_ENDPOINT = "/v1/settings/payment"

/**
 * Payment integration status (read-only). Credentials are managed on the server and are
 * never requested by or sent to the browser.
 */
export const paymentSettingsService = {
  /**
   * Returns null while the backend does not expose GET /v1/settings/payment yet (404),
   * so the UI can show "not configured" instead of an error.
   */
  async getPaymentSettings(signal?: AbortSignal): Promise<PaymentSettings | null> {
    try {
      const response = await api.get<ApiSuccessResponse<PaymentSettings>>(PAYMENT_SETTINGS_ENDPOINT, { signal })

      return response.data.data
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        return null
      }

      throw error
    }
  },
}

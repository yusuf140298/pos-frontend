export type PaymentProviderId = "midtrans" | "xendit"

export type PaymentMethodId = "qris"

export type PaymentEnvironment = "sandbox" | "production"

/**
 * Expected response of GET /v1/settings/payment.
 *
 * The backend does not provide this endpoint yet. The shape is the proposed contract:
 * it only describes the integration state and never contains credentials.
 */
export interface PaymentSettings {
  provider: PaymentProviderId
  is_configured: boolean
  environment: PaymentEnvironment
  methods: Array<{
    method: PaymentMethodId
    enabled: boolean
  }>
}

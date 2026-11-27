/**
 * Store settings as returned by GET /v1/settings/store
 * (App\Http\Resources\V1\Settings\StoreSettingResource).
 */
export interface StoreSettings {
  store_name: string
  store_logo_url: string | null
  store_address: string | null
  store_phone: string | null
  updated_at: string | null
}

/** PUT /v1/settings/store body. Null clears the address or phone. */
export interface UpdateStoreSettingsPayload {
  store_name: string
  store_address: string | null
  store_phone: string | null
}

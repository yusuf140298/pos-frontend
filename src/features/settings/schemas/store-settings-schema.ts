import { z } from "zod"

import type { StoreSettings, UpdateStoreSettingsPayload } from "@/types/store-settings"

/** Same rule as the backend (UpdateStoreSettingRequest::PHONE_REGEX), after removing formatting. */
const PHONE_PATTERN = /^\+?[0-9]{6,20}$/

/** Formatting characters the backend strips before validating, e.g. "(021) 555-0101". */
export function normalizePhone(value: string): string {
  return value.replace(/[\s\-().]/g, "")
}

export const storeSettingsSchema = z.object({
  store_name: z.string().trim().min(1, "Nama toko wajib diisi.").max(150, "Nama toko maksimal 150 karakter."),
  store_address: z.string().trim().max(1000, "Alamat maksimal 1000 karakter."),
  store_phone: z
    .string()
    .trim()
    .refine((value) => value === "" || PHONE_PATTERN.test(normalizePhone(value)), {
      message: "Nomor telepon hanya boleh berisi angka (boleh diawali +), 6–20 digit.",
    }),
})

export type StoreSettingsFormValues = z.infer<typeof storeSettingsSchema>

export function toStoreSettingsFormValues(settings: StoreSettings): StoreSettingsFormValues {
  return {
    store_name: settings.store_name,
    store_address: settings.store_address ?? "",
    store_phone: settings.store_phone ?? "",
  }
}

export function toUpdateStoreSettingsPayload(values: StoreSettingsFormValues): UpdateStoreSettingsPayload {
  const phone = normalizePhone(values.store_phone.trim())
  const address = values.store_address.trim()

  return {
    store_name: values.store_name.trim(),
    store_address: address === "" ? null : address,
    store_phone: phone === "" ? null : phone,
  }
}

import { z } from "zod"

import type { SimpleMasterDataPayload, SimpleMasterDataRecord } from "@/types/simple-master-data"

/** Same limits as the Store/Update requests of positions and job titles. */
export const NAME_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 1000

export const simpleMasterDataSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama wajib diisi.")
    .max(NAME_MAX_LENGTH, `Nama maksimal ${NAME_MAX_LENGTH} karakter.`),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  is_active: z.boolean(),
})

export type SimpleMasterDataFormValues = z.infer<typeof simpleMasterDataSchema>

export function toFormValues(record: SimpleMasterDataRecord | null): SimpleMasterDataFormValues {
  return {
    name: record?.name ?? "",
    description: record?.description ?? "",
    is_active: (record?.status ?? "active") === "active",
  }
}

export function toPayload(values: SimpleMasterDataFormValues): SimpleMasterDataPayload {
  const description = values.description.trim()

  return {
    name: values.name.trim(),
    description: description === "" ? null : description,
    status: values.is_active ? "active" : "inactive",
  }
}

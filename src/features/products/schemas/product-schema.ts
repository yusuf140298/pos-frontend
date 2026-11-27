import { z } from "zod"

import { decimalToRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import type { Product, ProductPayload } from "@/types/product"

/** StoreProductRequest::CODE_REGEX */
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9./_-]*$/
/** StoreProductRequest::MAX_PRICE */
const MAX_PRICE = 9_999_999_999_999.99

export const NAME_MAX_LENGTH = 255
export const DESCRIPTION_MAX_LENGTH = 2000

export const productSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Kode barang wajib diisi.")
    .max(50, "Kode barang maksimal 50 karakter.")
    .regex(CODE_PATTERN, "Kode hanya boleh berisi huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi."),
  name: z.string().trim().min(1, "Nama barang wajib diisi.").max(NAME_MAX_LENGTH, `Nama barang maksimal ${NAME_MAX_LENGTH} karakter.`),
  category_id: z.string().regex(/^\d+$/, "Pilih kategori."),
  unit_id: z.string().regex(/^\d+$/, "Pilih satuan."),
  /** Purchase price (API field `price`) as typed, Indonesian format, e.g. "12.500" or "12.500,50". */
  price: z
    .string()
    .min(1, "Harga beli wajib diisi.")
    .refine((value) => {
      const amount = Number(rupiahInputToDecimal(value))

      return Number.isFinite(amount) && amount >= 0 && amount <= MAX_PRICE
    }, "Harga beli tidak valid."),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  is_active: z.boolean(),
})

export type ProductFormValues = z.infer<typeof productSchema>

export const productFieldNames = ["code", "name", "category_id", "unit_id", "price", "description", "is_active"] as const

export function toProductFormValues(product: Product | null): ProductFormValues {
  return {
    code: product?.code ?? "",
    name: product?.name ?? "",
    category_id: product?.category?.id ? String(product.category.id) : "",
    unit_id: product?.unit?.id ? String(product.unit.id) : "",
    price: decimalToRupiahInput(product?.price),
    description: product?.description ?? "",
    is_active: product?.is_active ?? true,
  }
}

/** Collapses inner whitespace like the backend (NormalizesWhitespace::squishInputs). */
function squish(value: string): string {
  return value.trim().replace(/\s+/g, " ")
}

export function toProductPayload(values: ProductFormValues): ProductPayload {
  const description = values.description.trim()

  return {
    code: squish(values.code),
    name: squish(values.name),
    category_id: Number(values.category_id),
    unit_id: Number(values.unit_id),
    price: rupiahInputToDecimal(values.price),
    description: description === "" ? null : description,
    is_active: values.is_active,
  }
}

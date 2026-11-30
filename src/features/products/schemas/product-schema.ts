import { z } from "zod"

import { decimalToRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import type { ItemType, Product, ProductPayload } from "@/types/product"

/** StoreProductRequest::CODE_REGEX */
const CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9./_-]*$/
/** StoreProductRequest::MAX_PRICE */
const MAX_PRICE = 9_999_999_999_999.99

export const NAME_MAX_LENGTH = 255
export const DESCRIPTION_MAX_LENGTH = 2000

/** Optional decimal in Indonesian format ("12,5" / "1.250"), at most two decimals. */
const MINIMUM_STOCK_PATTERN = /^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/

/** "1.250,5" → "1250.5" (the API format). */
function quantityToDecimal(value: string): string {
  return value.trim().replace(/\./g, "").replace(",", ".")
}

/** 1250.5 → "1.250,5" */
function decimalToQuantityInput(value: number | null | undefined): string {
  return value === null || value === undefined ? "" : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(value)
}

export const productSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, "Kode barang wajib diisi.")
    .max(50, "Kode barang maksimal 50 karakter.")
    .regex(CODE_PATTERN, "Kode hanya boleh berisi huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi."),
  name: z.string().trim().min(1, "Nama barang wajib diisi.").max(NAME_MAX_LENGTH, `Nama barang maksimal ${NAME_MAX_LENGTH} karakter.`),
  inventory_type: z.enum(["RAW_MATERIAL", "INVENTORY_ASSET"]),
  category_id: z.string().regex(/^\d+$/, "Pilih kategori."),
  unit_id: z.string().regex(/^\d+$/, "Pilih satuan dasar."),
  /** "" = the base unit. */
  purchase_unit_id: z.string(),
  usage_unit_id: z.string(),
  minimum_stock: z
    .string()
    .trim()
    .refine((value) => value === "" || MINIMUM_STOCK_PATTERN.test(value), "Isi angka 0 atau lebih, maksimal 2 desimal (koma)."),
  /** Purchase price (API field `price`) as typed, Indonesian format, e.g. "12.500" or "12.500,50". */
  price: z
    .string()
    .min(1, "Harga beli wajib diisi.")
    .refine((value) => {
      const amount = Number(rupiahInputToDecimal(value))

      return Number.isFinite(amount) && amount >= 0 && amount <= MAX_PRICE
    }, "Harga beli tidak valid."),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  notes: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Catatan maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  is_active: z.boolean(),
})

export type ProductFormValues = z.infer<typeof productSchema>

export const productFieldNames = [
  "code",
  "name",
  "inventory_type",
  "category_id",
  "unit_id",
  "purchase_unit_id",
  "usage_unit_id",
  "price",
  "minimum_stock",
  "description",
  "notes",
  "is_active",
] as const

export function toProductFormValues(product: Product | null, initialType: ItemType = "RAW_MATERIAL"): ProductFormValues {
  return {
    code: product?.code ?? "",
    name: product?.name ?? "",
    inventory_type: product?.inventory_type ?? initialType,
    category_id: product?.category?.id ? String(product.category.id) : "",
    unit_id: product?.unit?.id ? String(product.unit.id) : "",
    purchase_unit_id: product?.purchase_unit?.id ? String(product.purchase_unit.id) : "",
    usage_unit_id: product?.usage_unit?.id ? String(product.usage_unit.id) : "",
    price: decimalToRupiahInput(product?.price),
    minimum_stock: decimalToQuantityInput(product?.minimum_stock),
    description: product?.description ?? "",
    notes: product?.notes ?? "",
    is_active: product?.is_active ?? true,
  }
}

/** Collapses inner whitespace like the backend (NormalizesWhitespace::squishInputs). */
function squish(value: string): string {
  return value.trim().replace(/\s+/g, " ")
}

/** Inventory assets have no purchase / usage unit and no minimum stock: those are sent as null. */
export function toProductPayload(values: ProductFormValues): ProductPayload {
  const description = values.description.trim()
  const notes = values.notes.trim()
  const isRawMaterial = values.inventory_type === "RAW_MATERIAL"
  const optionalId = (value: string) => (isRawMaterial && value !== "" ? Number(value) : null)

  return {
    code: squish(values.code),
    name: squish(values.name),
    inventory_type: values.inventory_type,
    category_id: Number(values.category_id),
    unit_id: Number(values.unit_id),
    purchase_unit_id: optionalId(values.purchase_unit_id),
    usage_unit_id: optionalId(values.usage_unit_id),
    price: rupiahInputToDecimal(values.price),
    minimum_stock: isRawMaterial && values.minimum_stock.trim() !== "" ? quantityToDecimal(values.minimum_stock) : null,
    description: description === "" ? null : description,
    notes: notes === "" ? null : notes,
    is_active: values.is_active,
  }
}

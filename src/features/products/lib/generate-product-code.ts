import { productService } from "@/services/product.service"
import type { ProductListParams } from "@/types/product"

/** Digits of the running number, e.g. 4 → "MKN-0005". */
const SEQUENCE_DIGITS = 4
/** How many following numbers to try when a code is already taken. */
const MAX_ATTEMPTS = 25

const baseQuery: ProductListParams = {
  search: "",
  category_id: null,
  unit_id: null,
  is_active: null,
  min_price: null,
  max_price: null,
  sort_by: "created_at",
  sort_direction: "desc",
  page: 1,
  per_page: 1,
}

export function formatProductCode(categoryCode: string, sequence: number): string {
  return `${categoryCode}-${String(sequence).padStart(SEQUENCE_DIGITS, "0")}`
}

export interface GeneratedProductCode {
  code: string
  /** Running number inside the category (number of products in it + 1, or the next free one). */
  sequence: number
}

/**
 * Suggests the next product code for a category: "<category code>-<number of products in
 * that category + 1>", e.g. "MKN-0005". Codes that already exist (also outside the category,
 * since product codes are unique) are skipped.
 *
 * The backend still enforces uniqueness, so two people saving at the same moment get a 422
 * and the form asks for a new code.
 */
export async function generateProductCode(
  categoryId: number,
  categoryCode: string,
  signal?: AbortSignal,
  startAfter?: number,
): Promise<GeneratedProductCode> {
  const { meta } = await productService.list({ ...baseQuery, category_id: categoryId }, signal)
  let sequence = Math.max(meta.total + 1, (startAfter ?? 0) + 1)

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++, sequence++) {
    const code = formatProductCode(categoryCode, sequence)
    // Search matches code or name with LIKE; compare exactly (codes are unique case-insensitively).
    const { items } = await productService.list({ ...baseQuery, search: code, per_page: 10 }, signal)

    if (!items.some((product) => product.code.toUpperCase() === code.toUpperCase())) {
      return { code, sequence }
    }
  }

  throw new Error("Tidak menemukan nomor kode yang masih kosong. Isi kode secara manual.")
}

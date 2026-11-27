import type { LucideIcon } from "lucide-react"

import type { ProductReferenceService } from "@/services/product-reference.service"

/** Fields shared by categories and units. */
export interface ProductReferenceRecord {
  id: number
  name: string
  description: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Values of the create / edit form; `code` holds the category code or the unit abbreviation. */
export interface ProductReferenceFormValues {
  name: string
  code: string
  description: string
  is_active: boolean
}

/** Every payload can switch the record on or off (used to deactivate instead of delete). */
export interface ProductReferencePayload {
  is_active: boolean
}

/** What uses the records of a page, e.g. products use categories, tables use table areas. */
export interface ReferenceUsage<TRecord> {
  /** Lowercase noun of the using records, e.g. "barang", "meja". */
  noun: string
  /** Reads the number of using records from the 409 message of a refused delete. */
  conflictCountPattern: RegExp
  /** Optional list column with the number of using records (e.g. tables_count). */
  column?: { label: string; getValue: (record: TRecord) => number | undefined }
}

/** Categories and units are used by products. */
export const productUsage: ReferenceUsage<ProductReferenceRecord> = {
  noun: "barang",
  conflictCountPattern: /used by (\d+) product/i,
}

/**
 * Everything that differs between the reference pages (categories, units, table areas). The
 * list, form and delete flows are shared.
 */
export interface ProductReferenceConfig<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload> {
  service: ProductReferenceService<TRecord, TPayload>
  icon: LucideIcon
  /** Lowercase noun used inside sentences, e.g. "kategori", "satuan". */
  label: string
  permissions: { create: string; update: string; delete: string }
  page: { title: string; description: string }
  /** The short identifier next to the name: category code or unit abbreviation. */
  codeField: {
    label: string
    placeholder: string
    hint: string
    maxLength: number
    /** Show and send the value in uppercase (the category API uppercases codes). */
    uppercase: boolean
    pattern?: RegExp
    patternMessage?: string
    /** API column used to sort by this field. */
    sortKey: string
    getValue: (record: TRecord) => string
    /** Which API error key belongs to this field ("code" / "abbreviation"). */
    errorKey: string
  }
  namePlaceholder: string
  descriptionPlaceholder: string
  /** Example values for the first-run empty state. */
  emptyExamples: string
  toPayload: (values: ProductReferenceFormValues) => TPayload
  /** Small label above the page title. Defaults to "Master Barang". */
  eyebrow?: string
  /** What uses these records. Defaults to products. */
  usage?: ReferenceUsage<TRecord>
}

export function usageOf<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload>(
  config: ProductReferenceConfig<TRecord, TPayload>,
): ReferenceUsage<TRecord> {
  return config.usage ?? productUsage
}

/** "kategori" → "Kategori" */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("id-ID") + text.slice(1)
}

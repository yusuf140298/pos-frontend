import { z } from "zod"

import type { ProductReferenceFormValues, ProductReferenceRecord } from "@/features/product-references/config"

/** Same limits as Store/UpdateCategoryRequest and Store/UpdateUnitRequest. */
export const NAME_MAX_LENGTH = 100
export const DESCRIPTION_MAX_LENGTH = 1000

/** The parts of a page's code field that affect validation. */
interface CodeFieldRules {
  label: string
  maxLength: number
  pattern?: RegExp
  patternMessage?: string
}

/** Builds the form schema for one page (the code field differs per page). */
export function createProductReferenceSchema(codeField: CodeFieldRules) {
  let code = z
    .string()
    .trim()
    .min(1, `${codeField.label} wajib diisi.`)
    .max(codeField.maxLength, `${codeField.label} maksimal ${codeField.maxLength} karakter.`)

  if (codeField.pattern) {
    code = code.regex(codeField.pattern, codeField.patternMessage ?? `${codeField.label} tidak valid.`)
  }

  return z.object({
    name: z.string().trim().min(1, "Nama wajib diisi.").max(NAME_MAX_LENGTH, `Nama maksimal ${NAME_MAX_LENGTH} karakter.`),
    code,
    type: z.string(),
    description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
    is_active: z.boolean(),
  }) satisfies z.ZodType<ProductReferenceFormValues>
}

export function toProductReferenceFormValues<TRecord extends ProductReferenceRecord>(
  record: TRecord | null,
  getCode: (record: TRecord) => string,
  type?: { getValue: (record: TRecord) => string; defaultValue: string },
): ProductReferenceFormValues {
  return {
    name: record?.name ?? "",
    code: record ? getCode(record) : "",
    type: type ? (record ? type.getValue(record) : type.defaultValue) : "",
    description: record?.description ?? "",
    is_active: record?.is_active ?? true,
  }
}

/** Collapses inner whitespace like the backend (NormalizesWhitespace::squishInputs). */
export function squish(value: string): string {
  return value.trim().replace(/\s+/g, " ")
}

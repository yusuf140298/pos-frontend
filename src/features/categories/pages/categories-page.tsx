import { Tags } from "lucide-react"

import { ProductReferencePage } from "@/features/product-references/components/product-reference-page"
import type { ProductReferenceConfig } from "@/features/product-references/config"
import { categoryService, type CategoryPayload } from "@/services/product-reference.service"
import type { Category } from "@/types/product"

/** StoreCategoryRequest::CODE_REGEX (the API uppercases the code first). */
const CATEGORY_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]*$/

const categoryConfig: ProductReferenceConfig<Category, CategoryPayload> = {
  service: categoryService,
  icon: Tags,
  label: "kategori",
  permissions: { create: "categories.create", update: "categories.update", delete: "categories.delete" },
  page: {
    title: "Kategori Barang",
    description: "Kelompokkan barang agar mudah dicari dan dilaporkan.",
  },
  codeField: {
    label: "Kode",
    placeholder: "MKN",
    hint: "Kode singkat huruf besar, angka, tanda hubung, atau garis bawah tanpa spasi. Contoh: MKN, MNM, ATK-01.",
    maxLength: 20,
    uppercase: true,
    pattern: CATEGORY_CODE_PATTERN,
    patternMessage: "Kode hanya boleh huruf, angka, tanda hubung, dan garis bawah tanpa spasi, diawali huruf atau angka.",
    sortKey: "code",
    getValue: (category) => category.code,
    errorKey: "code",
  },
  namePlaceholder: "Contoh: Makanan",
  descriptionPlaceholder: "Jenis barang dalam kategori ini (opsional)",
  emptyExamples: "Makanan, Minuman, atau Alat Tulis",
  toPayload: (values) => ({
    name: values.name,
    code: values.code,
    description: values.description === "" ? null : values.description,
    is_active: values.is_active,
  }),
}

export default function CategoriesPage() {
  return <ProductReferencePage config={categoryConfig} />
}

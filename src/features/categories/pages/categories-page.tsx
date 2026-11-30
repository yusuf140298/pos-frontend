import { Tags } from "lucide-react"

import { InventoryTypeBadge } from "@/features/products/components/inventory-type-badge"
import { inventoryTypes } from "@/features/products/lib/inventory-types"
import { ProductReferencePage } from "@/features/product-references/components/product-reference-page"
import type { ProductReferenceConfig } from "@/features/product-references/config"
import { categoryService, type CategoryPayload } from "@/services/product-reference.service"
import type { Category, InventoryType } from "@/types/product"

const categoryTypes: InventoryType[] = ["RAW_MATERIAL", "INVENTORY_ASSET", "GENERAL"]

/** StoreCategoryRequest::CODE_REGEX (the API uppercases the code first). */
const CATEGORY_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]*$/

const categoryConfig: ProductReferenceConfig<Category, CategoryPayload> = {
  service: categoryService,
  icon: Tags,
  label: "kategori",
  permissions: { create: "categories.create", update: "categories.update", delete: "categories.delete" },
  page: {
    title: "Kategori Inventory",
    description: "Kelompokkan barang agar mudah dicari dan dilaporkan. Jenis kategori menentukan barang apa yang boleh memakainya.",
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
  typeField: {
    label: "Jenis",
    hint: "Kategori Umum boleh dipakai bahan baku maupun barang inventaris. Jenis tidak bisa diubah selama masih dipakai barang jenis lain.",
    options: categoryTypes.map((type) => ({ value: type, label: inventoryTypes[type].label, description: inventoryTypes[type].description })),
    defaultValue: "RAW_MATERIAL",
    getValue: (category) => category.inventory_type,
    key: "inventory_type",
    renderBadge: (category) => <InventoryTypeBadge type={category.inventory_type} />,
  },
  toPayload: (values) => ({
    name: values.name,
    code: values.code,
    inventory_type: values.type as InventoryType,
    description: values.description === "" ? null : values.description,
    is_active: values.is_active,
  }),
}

export default function CategoriesPage() {
  return <ProductReferencePage config={categoryConfig} />
}

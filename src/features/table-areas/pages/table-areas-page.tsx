import { LayoutGrid } from "lucide-react"

import { ProductReferencePage } from "@/features/product-references/components/product-reference-page"
import type { ProductReferenceConfig } from "@/features/product-references/config"
import { tableAreaService } from "@/services/table.service"
import type { TableArea, TableAreaPayload } from "@/types/table"

/** StoreTableAreaRequest::CODE_REGEX (the API uppercases the code first). */
const AREA_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]*$/

const tableAreaConfig: ProductReferenceConfig<TableArea, TableAreaPayload> = {
  service: tableAreaService,
  icon: LayoutGrid,
  label: "area meja",
  eyebrow: "Master Data",
  permissions: { create: "table_areas.create", update: "table_areas.update", delete: "table_areas.delete" },
  page: {
    title: "Area Meja",
    description: "Kelompokkan meja berdasarkan lokasinya, misalnya ruang dalam, teras, atau lantai atas.",
  },
  codeField: {
    label: "Kode",
    placeholder: "IND",
    hint: "Kode singkat huruf besar, angka, tanda hubung, atau garis bawah tanpa spasi. Contoh: IND, OUT, LT-2.",
    maxLength: 50,
    uppercase: true,
    pattern: AREA_CODE_PATTERN,
    patternMessage: "Kode hanya boleh huruf, angka, tanda hubung, dan garis bawah tanpa spasi, diawali huruf atau angka.",
    sortKey: "code",
    getValue: (area) => area.code,
    errorKey: "code",
  },
  namePlaceholder: "Contoh: Indoor",
  descriptionPlaceholder: "Lokasi atau ciri area ini (opsional)",
  emptyExamples: "Indoor, Outdoor, atau Lantai 2",
  usage: {
    noun: "meja",
    conflictCountPattern: /still has (\d+) table/i,
    column: { label: "Meja", getValue: (area) => area.tables_count },
  },
  toPayload: (values) => ({
    name: values.name,
    code: values.code,
    description: values.description === "" ? null : values.description,
    is_active: values.is_active,
  }),
}

export default function TableAreasPage() {
  return <ProductReferencePage config={tableAreaConfig} />
}

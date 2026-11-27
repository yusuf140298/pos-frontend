import { Ruler } from "lucide-react"

import { ProductReferencePage } from "@/features/product-references/components/product-reference-page"
import type { ProductReferenceConfig } from "@/features/product-references/config"
import { unitService, type UnitPayload } from "@/services/product-reference.service"
import type { Unit } from "@/types/product"

const unitConfig: ProductReferenceConfig<Unit, UnitPayload> = {
  service: unitService,
  icon: Ruler,
  label: "satuan",
  permissions: { create: "units.create", update: "units.update", delete: "units.delete" },
  page: {
    title: "Satuan Barang",
    description: "Satuan yang dipakai untuk menjual dan menghitung stok barang.",
  },
  codeField: {
    label: "Singkatan",
    placeholder: "pcs",
    hint: "Singkatan yang tampil di struk dan daftar barang. Contoh: pcs, kg, ltr, box.",
    maxLength: 20,
    uppercase: false,
    sortKey: "abbreviation",
    getValue: (unit) => unit.abbreviation,
    errorKey: "abbreviation",
  },
  namePlaceholder: "Contoh: Pieces",
  descriptionPlaceholder: "Keterangan penggunaan satuan ini (opsional)",
  emptyExamples: "Pieces, Kilogram, atau Box",
  toPayload: (values) => ({
    name: values.name,
    abbreviation: values.code,
    description: values.description === "" ? null : values.description,
    is_active: values.is_active,
  }),
}

export default function UnitsPage() {
  return <ProductReferencePage config={unitConfig} />
}

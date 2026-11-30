import { useNavigate, useSearchParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { ProductForm } from "@/features/products/components/product-form"
import { isItemType } from "@/features/products/lib/inventory-types"
import { useListReturnHref } from "@/hooks/use-list-return-href"

export default function ProductCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/products")
  const [searchParams] = useSearchParams()
  const typeParameter = searchParams.get("type")
  const initialType = isItemType(typeParameter) ? typeParameter : "RAW_MATERIAL"

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Inventory"
        title="Tambah Barang"
        description="Pilih jenis barang (bahan baku atau barang inventaris), kategori untuk kode otomatis, lalu satuan dan harga."
        actions={<BackToListButton href={listHref} />}
      />

      <ProductForm product={null} initialType={initialType} cancelHref={listHref} onSaved={(product) => navigate(listHref, { state: { highlightId: product.id } })} />
    </div>
  )
}

import { useNavigate } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { ProductForm } from "@/features/products/components/product-form"
import { useListReturnHref } from "@/hooks/use-list-return-href"

export default function ProductCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/products")

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Barang"
        title="Tambah Barang"
        description="Pilih kategori untuk membuat kode otomatis, lalu lengkapi nama, satuan, dan harga beli."
        actions={<BackToListButton href={listHref} />}
      />

      <ProductForm product={null} cancelHref={listHref} onSaved={(product) => navigate(listHref, { state: { highlightId: product.id } })} />
    </div>
  )
}

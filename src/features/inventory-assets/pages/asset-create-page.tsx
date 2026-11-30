import { useNavigate } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { AssetForm } from "@/features/inventory-assets/components/asset-form"
import { useListReturnHref } from "@/hooks/use-list-return-href"

export default function AssetCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/inventory-assets")

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Daftarkan Aset"
        description="Catat satu unit atau satu lot barang inventaris beserta lokasi, kondisi, dan harga perolehannya."
        actions={<BackToListButton href={listHref} />}
      />

      <AssetForm asset={null} cancelHref={listHref} onSaved={(asset) => navigate(`/inventory-assets/${asset.id}`, { replace: true })} />
    </div>
  )
}

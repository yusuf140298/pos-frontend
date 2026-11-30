import { useCallback } from "react"
import { useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { AssetForm } from "@/features/inventory-assets/components/asset-form"
import { AssetLoadError, AssetLoading } from "@/features/inventory-assets/components/asset-ui"
import { useApiResource } from "@/hooks/use-api-resource"
import { inventoryAssetService } from "@/services/inventory-asset.service"

export default function AssetEditPage() {
  const { assetId } = useParams()
  const navigate = useNavigate()
  const id = Number(assetId)
  const detailHref = `/inventory-assets/${id}`

  const load = useCallback((signal: AbortSignal) => inventoryAssetService.get(id, signal), [id])
  const { status, data: asset, error, reload } = useApiResource(load)

  if (status === "loading") {
    return <AssetLoading />
  }

  if (status === "error" || !asset) {
    return <AssetLoadError error={error} onRetry={() => void reload().catch(() => undefined)} />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Edit Aset"
        description={`${asset.inventory_code} · ${asset.product.name}`}
        actions={<BackToListButton href={detailHref} />}
      />

      {asset.status === "DISPOSED" ? (
        <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Aset ini sudah dihapuskan sehingga tidak bisa diubah lagi.</p>
      ) : (
        <AssetForm key={asset.id} asset={asset} cancelHref={detailHref} onSaved={(saved) => navigate(`/inventory-assets/${saved.id}`)} />
      )}
    </div>
  )
}

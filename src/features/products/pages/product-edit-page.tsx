import { useCallback } from "react"
import { CircleAlert, PackageX, RefreshCw } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { ProductForm } from "@/features/products/components/product-form"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { productService } from "@/services/product.service"

export default function ProductEditPage() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const listHref = useListReturnHref("/products")
  const id = Number(productId)

  const loadProduct = useCallback((signal: AbortSignal) => productService.get(id, signal), [id])
  const { status, data: product, error, reload } = useApiResource(loadProduct)

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat data barang">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24 rounded" />
          <Skeleton className="h-8 w-56 rounded-lg" />
          <Skeleton className="h-4 w-72 max-w-full rounded" />
        </div>
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-5">
            <Skeleton className="size-28 rounded-2xl" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-24 rounded-xl sm:col-span-2" />
          </div>
        </div>
      </div>
    )
  }

  if (status === "error" || !product) {
    const isNotFound = error?.status === 404

    return (
      <div className="rounded-2xl border border-border bg-card">
        {isNotFound ? (
          <EmptyState
            icon={PackageX}
            title="Barang tidak ditemukan"
            description="Data barang ini tidak ada atau sudah dihapus."
            action={
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke data barang</Link>
              </Button>
            }
            className="py-20"
          />
        ) : (
          <EmptyState
            icon={CircleAlert}
            title="Data barang tidak dapat dimuat"
            description={error?.message}
            action={
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            }
            className="py-20"
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Inventory"
        title="Edit Barang"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{product.name}</span>
            <span className="font-mono text-xs">{product.code}</span>
            <ActiveStatusBadge status={product.is_active ? "active" : "inactive"} />
          </span>
        }
        actions={<BackToListButton href={listHref} />}
      />

      <ProductForm
        key={product.id}
        product={product}
        cancelHref={listHref}
        onSaved={(saved) => navigate(listHref, { state: { highlightId: saved.id } })}
      />
    </div>
  )
}

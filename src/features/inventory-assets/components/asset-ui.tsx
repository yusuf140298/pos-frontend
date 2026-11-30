import { CircleAlert, RefreshCw, SearchX } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { assetConditions, describeAssetError } from "@/features/inventory-assets/lib/asset-labels"
import { cn } from "@/lib/utils"
import type { ApiError } from "@/types/api"
import type { AssetCondition, AssetStatus } from "@/types/asset"

export function AssetConditionBadge({ condition }: { condition: AssetCondition }) {
  const info = assetConditions[condition]

  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", info.className)}>{info.label}</span>
}

export function AssetStatusBadge({ status }: { status: AssetStatus }) {
  return (
    <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-stone-100 text-stone-500 ring-stone-200")}>
      {status === "ACTIVE" ? "Aktif" : "Dihapuskan"}
    </span>
  )
}

export function AssetLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat aset">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-8 w-64 rounded-lg" />
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

export function AssetLoadError({ error, onRetry }: { error: ApiError | null; onRetry: () => void }) {
  const isNotFound = error?.status === 404

  return (
    <div className="rounded-2xl border border-border bg-card">
      <EmptyState
        icon={isNotFound ? SearchX : CircleAlert}
        title={isNotFound ? "Aset tidak ditemukan" : "Aset tidak dapat dimuat"}
        description={isNotFound ? "Aset ini tidak ada atau sudah dihapus." : describeAssetError(error, "Silakan coba lagi.")}
        action={
          isNotFound || error?.status === 403 ? (
            <Button asChild variant="outline" className="h-10 rounded-xl px-4">
              <Link to="/inventory-assets">Kembali ke daftar aset</Link>
            </Button>
          ) : (
            <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={onRetry}>
              <RefreshCw className="size-4" aria-hidden="true" />
              Coba lagi
            </Button>
          )
        }
        className="py-20"
      />
    </div>
  )
}

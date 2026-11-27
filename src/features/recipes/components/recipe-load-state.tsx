import { CircleAlert, RefreshCw, SearchX } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { describeRecipeError } from "@/features/recipes/lib/recipe-labels"
import type { ApiError } from "@/types/api"

export function RecipeLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuat resep">
      <div className="space-y-2">
        <Skeleton className="h-3 w-24 rounded" />
        <Skeleton className="h-8 w-64 rounded-lg" />
      </div>
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  )
}

export function RecipeLoadError({ error, onRetry }: { error: ApiError | null; onRetry: () => void }) {
  const isNotFound = error?.status === 404

  return (
    <div className="rounded-2xl border border-border bg-card">
      <EmptyState
        icon={isNotFound ? SearchX : CircleAlert}
        title={isNotFound ? "Resep tidak ditemukan" : "Resep tidak dapat dimuat"}
        description={isNotFound ? "Resep ini tidak ada atau sudah dihapus." : describeRecipeError(error, "Silakan coba lagi.")}
        action={
          isNotFound || error?.status === 403 ? (
            <Button asChild variant="outline" className="h-10 rounded-xl px-4">
              <Link to="/recipes">Kembali ke daftar resep</Link>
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

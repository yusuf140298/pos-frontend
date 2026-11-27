import { useCallback, useState } from "react"
import { CopyPlus, Loader2, Lock } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { RecipeLoadError, RecipeLoading } from "@/features/recipes/components/recipe-load-state"
import { RecipeForm } from "@/features/recipes/components/recipe-form"
import { RecipeStatusPill } from "@/features/recipes/components/recipe-ui"
import { describeRecipeError } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { recipeService } from "@/services/recipe.service"
import type { Recipe } from "@/types/recipe"

/** Edits an unlocked version. Locked (used by sales) or archived versions offer a new version instead. */
export default function RecipeEditPage() {
  const { recipeId } = useParams()
  const navigate = useNavigate()
  const id = Number(recipeId)
  const detailHref = `/recipes/${id}`

  const load = useCallback((signal: AbortSignal) => recipeService.get(id, signal), [id])
  const { status, data: recipe, error, reload } = useApiResource(load)

  if (status === "loading") {
    return <RecipeLoading />
  }

  if (status === "error" || !recipe) {
    return <RecipeLoadError error={error} onRetry={() => void reload().catch(() => undefined)} />
  }

  const isLocked = recipe.locked === true || recipe.status === "ARCHIVED"

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resep & HPP"
        title="Edit Resep"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{recipe.name}</span>
            <span className="font-mono text-xs">{recipe.recipe_code}</span>
            <RecipeStatusPill status={recipe.status} />
          </span>
        }
        actions={<BackToListButton href={detailHref} />}
      />

      {isLocked ? (
        <LockedNotice recipe={recipe} detailHref={detailHref} onCopied={(copy) => navigate(`/recipes/${copy.id}/edit`, { replace: true })} />
      ) : (
        <>
          {recipe.status === "ACTIVE" && (
            <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Resep ini sedang aktif tetapi belum dipakai penjualan. Perubahan langsung berlaku untuk penjualan berikutnya.
            </p>
          )}
          <RecipeForm key={recipe.id} recipe={recipe} cancelHref={detailHref} onSaved={(saved) => navigate(`/recipes/${saved.id}`)} />
        </>
      )}
    </div>
  )
}

function LockedNotice({ recipe, detailHref, onCopied }: { recipe: Recipe; detailHref: string; onCopied: (copy: Recipe) => void }) {
  const { can } = useAuth()
  const [isCopying, setIsCopying] = useState(false)
  const canCopy = can("inventory_recipes.create") && recipe.menu !== undefined

  const copy = async () => {
    if (!recipe.menu) {
      return
    }

    setIsCopying(true)

    try {
      const created = await recipeService.copy(recipe.menu.id, recipe.id)
      toast.success("Versi baru dibuat", { description: `${created.recipe_code} (draft), disalin dari versi ${recipe.version}.` })
      onCopied(created)
    } catch (error) {
      toast.error("Versi baru gagal dibuat", { description: describeRecipeError(error, "Silakan coba lagi.") })
    } finally {
      setIsCopying(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-14 text-center shadow-soft">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-stone-100">
        <Lock className="size-5 text-stone-500" aria-hidden="true" />
      </span>
      <div className="max-w-md space-y-1.5">
        <h2 className="text-lg font-semibold">{recipe.status === "ARCHIVED" ? "Resep sudah diarsipkan" : "Resep terkunci"}</h2>
        <p className="text-sm text-muted-foreground">
          Versi ini sudah dipakai penjualan atau pemakaian bahan, jadi bahan dan takarannya tidak bisa diubah agar HPP transaksi lama tetap sama. Buat versi baru dari resep ini lalu ubah versi barunya.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild variant="outline" className="h-10 rounded-xl px-4">
          <Link to={detailHref}>Lihat detail</Link>
        </Button>
        {canCopy && (
          <Button onClick={() => void copy()} disabled={isCopying} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
            {isCopying ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CopyPlus className="size-4" aria-hidden="true" />}
            Buat versi baru
          </Button>
        )}
      </div>
    </div>
  )
}

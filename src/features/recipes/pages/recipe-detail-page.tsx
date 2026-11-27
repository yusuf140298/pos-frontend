import { useCallback, useId, useState, type ReactNode } from "react"
import { CircleAlert, CopyPlus, History, Loader2, Lock, Pause, Pencil, Play, RefreshCw, Trash2 } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { toast } from "sonner"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ConfirmDialog } from "@/features/finance/components/finance-ui"
import { ActivateRecipeDialog, DeleteRecipeDialog } from "@/features/recipes/components/recipe-dialogs"
import { RecipeLoadError, RecipeLoading } from "@/features/recipes/components/recipe-load-state"
import { CostWarnings, RecipeCostSummary, RecipeCostTable, RecipeStatusPill } from "@/features/recipes/components/recipe-ui"
import { describeRecipeError, formatPercent, formatRecipeQuantity, parseDecimal, toDecimalString } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { formatCalendarDate, formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import { recipeService } from "@/services/recipe.service"
import type { Recipe, RecipeCost } from "@/types/recipe"

type Dialog = "activate" | "deactivate" | "delete" | null

/** One recipe version: ingredients, current cost (backend), versions and lifecycle actions. */
export default function RecipeDetailPage() {
  const { recipeId } = useParams()
  const navigate = useNavigate()
  const { can } = useAuth()
  const id = Number(recipeId)

  const load = useCallback((signal: AbortSignal) => recipeService.get(id, signal), [id])
  const { status, data: recipe, error, reload, setData } = useApiResource(load)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dialogSession, setDialogSession] = useState(0)
  const [isCopying, setIsCopying] = useState(false)
  const [costVersion, setCostVersion] = useState(0)

  if (status === "loading") {
    return <RecipeLoading />
  }

  if (status === "error" || !recipe) {
    return <RecipeLoadError error={error} onRetry={() => void reload().catch(() => undefined)} />
  }

  const isArchived = recipe.status === "ARCHIVED"
  const isEditable = !isArchived && recipe.locked !== true
  const canUpdate = can("inventory_recipes.update")
  const canActivate = can("inventory_recipes.activate")
  const canCreate = can("inventory_recipes.create")
  const canDelete = can("inventory_recipes.delete")

  const open = (next: Dialog) => {
    setDialogSession((session) => session + 1)
    setDialog(next)
  }

  const refresh = (updated: Recipe) => {
    setData(updated)
    setDialog(null)
    setCostVersion((version) => version + 1)
  }

  const copy = async () => {
    if (!recipe.menu) {
      return
    }

    setIsCopying(true)

    try {
      const created = await recipeService.copy(recipe.menu.id, recipe.id)
      toast.success("Versi baru dibuat", { description: `${created.recipe_code} (draft), disalin dari versi ${recipe.version}.` })
      navigate(`/recipes/${created.id}/edit`)
    } catch (caught) {
      toast.error("Versi baru gagal dibuat", { description: describeRecipeError(caught, "Silakan coba lagi.") })
    } finally {
      setIsCopying(false)
    }
  }

  const actions = (
    <div className="flex flex-wrap gap-2">
      <BackToListButton href="/recipes" />
      {canUpdate && isEditable && (
        <Button asChild variant="outline" className="h-10 gap-2 rounded-xl px-4">
          <Link to={`/recipes/${recipe.id}/edit`}>
            <Pencil className="size-4" aria-hidden="true" />
            Edit
          </Link>
        </Button>
      )}
      {canCreate && recipe.menu && (
        <Button variant="outline" onClick={() => void copy()} disabled={isCopying} className="h-10 gap-2 rounded-xl px-4">
          {isCopying ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CopyPlus className="size-4" aria-hidden="true" />}
          Versi baru
        </Button>
      )}
      {canActivate && (recipe.status === "DRAFT" || recipe.status === "INACTIVE") && (
        <Button onClick={() => open("activate")} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
          <Play className="size-4" aria-hidden="true" />
          Aktifkan
        </Button>
      )}
      {canActivate && recipe.status === "ACTIVE" && (
        <Button variant="outline" onClick={() => open("deactivate")} className="h-10 gap-2 rounded-xl px-4">
          <Pause className="size-4" aria-hidden="true" />
          Nonaktifkan
        </Button>
      )}
      {canDelete && !isArchived && (
        <Button variant="outline" onClick={() => open("delete")} className="h-10 gap-2 rounded-xl px-4 text-red-600 hover:bg-red-50 hover:text-red-700">
          <Trash2 className="size-4" aria-hidden="true" />
          Hapus
        </Button>
      )}
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resep & HPP"
        title={recipe.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{recipe.recipe_code}</span>
            <span>· versi {recipe.version}</span>
            <RecipeStatusPill status={recipe.status} />
            {recipe.locked && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Lock className="size-3" aria-hidden="true" />
                Terkunci (sudah dipakai penjualan)
              </span>
            )}
          </span>
        }
        actions={actions}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {can("inventory_recipes.view_cost") ? (
            <CostPanel key={`${recipe.id}-${costVersion}`} recipe={recipe} />
          ) : (
            <IngredientsPanel recipe={recipe} />
          )}
        </div>

        <aside className="space-y-6">
          <Panel title="Informasi">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Fact label="Menu" wide>
                {recipe.menu ? (
                  <>
                    {recipe.menu.name} <span className="font-mono text-xs text-muted-foreground">{recipe.menu.code}</span>
                  </>
                ) : (
                  "—"
                )}
              </Fact>
              <Fact label="Harga jual">{recipe.menu ? formatRupiah(recipe.menu.price) : "—"}</Fact>
              <Fact label="Hasil">
                {formatRecipeQuantity(recipe.yield_quantity)} {recipe.yield_unit?.name ?? "porsi"}
              </Fact>
              <Fact label="Berlaku mulai">{formatCalendarDate(recipe.effective_date) ?? "Belum diaktifkan"}</Fact>
              <Fact label="Berakhir">{recipe.effective_date ? (formatCalendarDate(recipe.expired_date) ?? "Seterusnya") : "—"}</Fact>
              <Fact label="Diperbarui" wide>
                {formatDateTime(recipe.updated_at) ?? "—"}
              </Fact>
            </dl>
            {recipe.description && <p className="mt-3 text-sm text-muted-foreground">{recipe.description}</p>}
            {recipe.notes && <p className="mt-2 rounded-lg bg-stone-50 px-3 py-2 text-sm text-muted-foreground">{recipe.notes}</p>}
          </Panel>

          <VersionsPanel recipe={recipe} />
        </aside>
      </div>

      {dialog === "activate" && <ActivateRecipeDialog key={dialogSession} recipe={recipe} onClose={() => setDialog(null)} onDone={refresh} />}
      {dialog === "deactivate" && (
        <ConfirmDialog
          key={dialogSession}
          open
          onOpenChange={(isOpen) => !isOpen && setDialog(null)}
          title="Nonaktifkan resep?"
          description="Penjualan berikutnya tidak memakai resep ini, sehingga HPP-nya tercatat belum lengkap sampai ada resep aktif lain. Penjualan lama tidak berubah."
          confirmLabel="Ya, nonaktifkan"
          tone="danger"
          onConfirm={async () => {
            try {
              const updated = await recipeService.deactivate(recipe.id)
              toast.success("Resep dinonaktifkan", { description: updated.recipe_code })
              refresh(updated)

              return true
            } catch (caught) {
              toast.error("Resep gagal dinonaktifkan", { description: describeRecipeError(caught, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
      {dialog === "delete" && (
        <DeleteRecipeDialog
          key={dialogSession}
          recipe={recipe}
          onClose={() => setDialog(null)}
          onDone={(result) => {
            setDialog(null)

            if (result === "archived") {
              void reload().catch(() => undefined)
            } else {
              navigate("/recipes", { replace: true })
            }
          }}
        />
      )}
    </div>
  )
}

/** Cost at today's average costs for N portions; "Hitung ulang" asks the server again. */
function CostPanel({ recipe }: { recipe: Recipe }) {
  const portionsId = useId()
  const [portionsInput, setPortionsInput] = useState("1")
  const [request, setRequest] = useState({ portions: "1", count: 0 })
  const parsed = parseDecimal(portionsInput, 4)
  const isPortionsValid = parsed !== null && parsed > 0

  return (
    <Panel
      title="HPP resep"
      description="Dihitung server dari harga modal rata-rata saat ini. Penjualan lama tetap memakai HPP yang tercatat saat transaksi."
      action={
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault()

            if (isPortionsValid) {
              setRequest((current) => ({ portions: toDecimalString(portionsInput), count: current.count + 1 }))
            }
          }}
        >
          <div className="space-y-1">
            <label htmlFor={portionsId} className="text-xs font-medium text-muted-foreground">
              Jumlah porsi
            </label>
            <Input id={portionsId} inputMode="decimal" value={portionsInput} onChange={(event) => setPortionsInput(event.target.value)} aria-invalid={!isPortionsValid || undefined} className="h-9 w-24 rounded-lg tabular-nums" />
          </div>
          <Button type="submit" variant="outline" disabled={!isPortionsValid} className="h-9 gap-1.5 rounded-lg px-3">
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Hitung ulang
          </Button>
        </form>
      }
    >
      <CostResult key={request.count} recipeId={recipe.id} portions={request.portions} />
    </Panel>
  )
}

/** One cost request; remounted (new key) for every "Hitung ulang". */
function CostResult({ recipeId, portions }: { recipeId: number; portions: string }) {
  const load = useCallback((signal: AbortSignal) => recipeService.cost(recipeId, portions, signal), [recipeId, portions])
  const { status, data: cost, error } = useApiResource<RecipeCost>(load)

  if (status === "loading") {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-20 rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-48 rounded-xl" />
      </div>
    )
  }

  if (!cost) {
    return (
      <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        {describeRecipeError(error, "Biaya resep tidak dapat dihitung.")}
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <RecipeCostSummary cost={cost} />
      <CostWarnings warnings={cost.warnings} />
      <RecipeCostTable cost={cost} />
    </div>
  )
}

/** Without inventory_recipes.view_cost: ingredients and quantities only. */
function IngredientsPanel({ recipe }: { recipe: Recipe }) {
  return (
    <Panel title="Bahan baku" description="Akun Anda tidak memiliki izin melihat biaya resep, jadi hanya takaran yang ditampilkan.">
      <ul className="divide-y divide-border rounded-xl border border-border">
        {(recipe.items ?? []).map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0">
              <span className="block truncate font-medium">{item.product.name ?? `Barang #${item.product.id}`}</span>
              <span className="text-xs text-muted-foreground">
                {item.preparation_loss_percentage > 0 && `Susut ${formatPercent(item.preparation_loss_percentage)}`}
                {item.notes && ` · ${item.notes}`}
              </span>
            </span>
            <span className="shrink-0 tabular-nums">
              {formatRecipeQuantity(item.quantity)} {item.unit.abbreviation ?? item.unit.name}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function VersionsPanel({ recipe }: { recipe: Recipe }) {
  const load = useCallback((signal: AbortSignal) => recipeService.versions(recipe.id, signal), [recipe.id])
  const { status, data: versions, error, reload } = useApiResource(load)

  return (
    <Panel title="Riwayat versi" icon={History}>
      {status === "loading" ? (
        <Skeleton className="h-32 rounded-xl" />
      ) : !versions ? (
        <div className="space-y-2 text-sm text-red-700">
          <p>{describeRecipeError(error, "Riwayat versi tidak dapat dimuat.")}</p>
          <Button variant="outline" size="sm" onClick={() => void reload().catch(() => undefined)} className="h-8 rounded-lg">
            Coba lagi
          </Button>
        </div>
      ) : (
        <ol className="space-y-1.5">
          {versions.map((version) => (
            <li key={version.id}>
              <Link
                to={`/recipes/${version.id}`}
                aria-current={version.id === recipe.id ? "page" : undefined}
                className={cn("flex items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-colors", version.id === recipe.id ? "border-brand/40 bg-brand-light/40" : "border-border hover:bg-stone-50")}
              >
                <span className="w-9 shrink-0 font-semibold tabular-nums">v{version.version}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-muted-foreground">
                    {version.effective_date ? `${formatCalendarDate(version.effective_date)} – ${formatCalendarDate(version.expired_date) ?? "seterusnya"}` : "Belum diaktifkan"}
                  </span>
                  <span className="text-xs text-muted-foreground">{version.items?.length ?? 0} bahan</span>
                </span>
                <RecipeStatusPill status={version.status} />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

function Panel({ title, description, action, icon: Icon, children }: { title: string; description?: string; action?: ReactNode; icon?: typeof History; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-foreground">
            {Icon && <Icon className="size-4 text-stone-400" aria-hidden="true" />}
            {title}
          </h2>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Fact({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", wide && "col-span-2")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium text-foreground">{children}</dd>
    </div>
  )
}

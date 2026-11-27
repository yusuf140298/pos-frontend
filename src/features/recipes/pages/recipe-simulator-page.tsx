import { useCallback, useEffect, useId, useState } from "react"
import { Calculator, CircleAlert, Loader2, UtensilsCrossed, X } from "lucide-react"
import { Link } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { CostWarnings, RecipeCostSummary, RecipeCostTable } from "@/features/recipes/components/recipe-ui"
import { describeRecipeError, parseDecimal, recipeStatuses, toDecimalString } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { recipeService } from "@/services/recipe.service"
import type { Recipe, RecipeCost } from "@/types/recipe"

interface MenuChoice {
  id: number
  code: string
  name: string
  price: number
}

/**
 * Read-only HPP simulation: a menu, one of its recipe versions and a number of portions. The
 * backend (POST /recipes/calculate) returns the ingredient requirements and costs; no stock,
 * valuation or journal is touched.
 */
export default function RecipeSimulatorPage() {
  const [menu, setMenu] = useState<MenuChoice | null>(null)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resep & HPP"
        title="Simulasi HPP"
        description="Hitung kebutuhan bahan dan biaya untuk sejumlah porsi. Simulasi tidak mengurangi stok dan tidak membuat jurnal."
      />

      <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <h2 className="text-[15px] font-semibold">1. Pilih menu</h2>
        {menu ? (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-stone-50 px-4 py-3">
            <UtensilsCrossed className="size-5 shrink-0 text-stone-400" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{menu.name}</p>
              <p className="text-xs text-muted-foreground">
                <span className="font-mono">{menu.code}</span> · harga jual {formatRupiah(menu.price)}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setMenu(null)} className="h-8 gap-1 rounded-lg">
              <X className="size-3.5" aria-hidden="true" />
              Ganti
            </Button>
          </div>
        ) : (
          <MenuPicker label="Cari menu" onSelect={(picked) => setMenu({ id: picked.id, code: picked.code, name: picked.name, price: picked.price })} />
        )}
      </section>

      {menu && <MenuSimulation key={menu.id} menu={menu} />}
    </div>
  )
}

function MenuSimulation({ menu }: { menu: MenuChoice }) {
  const selectId = useId()
  const portionsId = useId()

  const loadVersions = useCallback(
    async (signal: AbortSignal) => (await recipeService.list({ search: "", menu_id: menu.id, status: null, sort_by: "version", sort_direction: "desc", page: 1, per_page: 50 }, signal)).items.filter((recipe) => recipe.status !== "ARCHIVED"),
    [menu.id],
  )
  const versions = useApiResource(loadVersions)
  const defaultRecipe = versions.data?.find((recipe) => recipe.status === "ACTIVE") ?? versions.data?.[0] ?? null
  const [chosenId, setChosenId] = useState<number | null>(null)
  const recipeId = chosenId ?? defaultRecipe?.id ?? null
  const [portionsInput, setPortionsInput] = useState("1")
  const portions = parseDecimal(portionsInput, 4)

  if (versions.status === "loading") {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Memuat resep menu…
      </div>
    )
  }

  if (!versions.data) {
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{describeRecipeError(versions.error, "Resep menu tidak dapat dimuat.")}</p>
  }

  if (versions.data.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
        <p>Menu ini belum punya resep, jadi HPP-nya belum bisa dihitung.</p>
        <Button asChild variant="outline" className="h-9 rounded-lg bg-card">
          <Link to="/recipes/create" state={{ menu }}>
            Buat resep untuk menu ini
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <>
      <section className="grid gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft sm:grid-cols-[minmax(0,1fr)_200px]">
        <div className="space-y-1.5">
          <label htmlFor={selectId} className="text-sm font-medium">
            2. Versi resep
          </label>
          <Select value={recipeId ? String(recipeId) : ""} onValueChange={(value) => setChosenId(Number(value))}>
            <SelectTrigger id={selectId} className="h-11 w-full rounded-xl">
              <SelectValue placeholder="Pilih versi" />
            </SelectTrigger>
            <SelectContent>
              {versions.data.map((recipe) => (
                <SelectItem key={recipe.id} value={String(recipe.id)}>
                  v{recipe.version} · {recipe.recipe_code} · {recipeStatuses[recipe.status].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <label htmlFor={portionsId} className="text-sm font-medium">
            3. Jumlah produksi (porsi)
          </label>
          <Input id={portionsId} inputMode="decimal" value={portionsInput} onChange={(event) => setPortionsInput(event.target.value)} aria-invalid={portions === null || portions <= 0 || undefined} className="h-11 rounded-xl tabular-nums" />
          {(portions === null || portions <= 0) && <p className="text-xs text-red-600">Isi angka lebih dari 0.</p>}
        </div>
      </section>

      {recipeId && portions !== null && portions > 0 && <SimulationResult key={recipeId} recipeId={recipeId} portions={toDecimalString(portionsInput)} />}
    </>
  )
}

const DEBOUNCE_MS = 400

function SimulationResult({ recipeId, portions }: { recipeId: number; portions: string }) {
  const loadRecipe = useCallback((signal: AbortSignal) => recipeService.get(recipeId, signal), [recipeId])
  const recipe = useApiResource<Recipe>(loadRecipe)
  const [state, setState] = useState<{ key: string; cost: RecipeCost | null; error: string | null }>({ key: "", cost: null, error: null })
  const data = recipe.data
  const key = data ? `${data.id}:${portions}` : ""

  useEffect(() => {
    if (!data || !data.menu) {
      return
    }

    const menuId = data.menu.id
    const controller = new AbortController()
    const timeout = window.setTimeout(() => {
      recipeService
        .calculate(
          {
            menu_id: menuId,
            quantity: portions,
            yield_quantity: String(data.yield_quantity),
            items: (data.items ?? []).map((item) => ({
              product_id: item.product.id,
              quantity: String(item.quantity),
              unit_id: item.unit.id,
              preparation_loss_percentage: String(item.preparation_loss_percentage),
              notes: null,
            })),
          },
          controller.signal,
        )
        .then((cost) => setState({ key: `${data.id}:${portions}`, cost, error: null }))
        .catch((error: unknown) => {
          if (!controller.signal.aborted) {
            setState({ key: `${data.id}:${portions}`, cost: null, error: describeRecipeError(error, "Simulasi tidak dapat dihitung.") })
          }
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [data, portions])

  if (recipe.status === "error") {
    return <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{describeRecipeError(recipe.error, "Resep tidak dapat dimuat.")}</p>
  }

  const isLoading = state.key !== key || recipe.status === "loading"

  return (
    <section aria-busy={isLoading} className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <Calculator className="size-4 text-stone-400" aria-hidden="true" />
          Hasil simulasi
        </h2>
        {isLoading && (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            Menghitung…
          </span>
        )}
      </div>
      {state.error && !isLoading ? (
        <p className="flex gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {state.error}
        </p>
      ) : state.cost ? (
        <div className={isLoading ? "space-y-4 opacity-60 transition-opacity" : "space-y-4 transition-opacity"}>
          <RecipeCostSummary cost={state.cost} />
          <CostWarnings warnings={state.cost.warnings} />
          <RecipeCostTable cost={state.cost} />
        </div>
      ) : null}
    </section>
  )
}

import { useId } from "react"
import { Package, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { useProductReferenceOptions } from "@/features/products/hooks/use-product-reference-options"
import { PeriodFilter } from "@/features/menu-costing/components/menu-costing-ui"
import { ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { IngredientPicker } from "@/features/recipes/components/ingredient-picker"

const ALL_VALUE = "all"
const NO_EXCLUDED = new Set<number>()

/** Period, product category and product filters of the ingredient reports (in the URL). */
export function IngredientFilters({ searchParams, updateParams }: { searchParams: URLSearchParams; updateParams: (changes: Record<string, string | null>) => void }) {
  const categoryId = useId()
  const { categories } = useProductReferenceOptions()
  const productId = Number(searchParams.get("product")) || null
  const productName = searchParams.get("product_name")
  const category = Number(searchParams.get("category")) || null

  return (
    <div className="space-y-3">
      <PeriodFilter searchParams={searchParams} updateParams={updateParams} />
      <div className="grid gap-3 @xl/toolbar:grid-cols-2">
        {productId ? (
          <div className="flex h-10 items-center gap-2 rounded-xl border border-border bg-stone-50 pr-1 pl-3 text-sm">
            <Package className="size-4 shrink-0 text-stone-400" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">
              Bahan: <span className="font-medium text-foreground">{productName ?? `#${productId}`}</span>
            </span>
            <Button variant="ghost" size="icon" onClick={() => updateParams({ product: null, product_name: null })} aria-label="Hapus filter bahan" className="size-8 rounded-lg">
              <X className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <IngredientPicker excludedIds={NO_EXCLUDED} placeholder="Filter bahan baku…" onSelect={(product) => updateParams({ product: String(product.id), product_name: product.name })} />
        )}
        <ToolbarSelect id={categoryId} label="Kategori bahan" value={category ? String(category) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
          <SelectItem value={ALL_VALUE}>{categories.status === "forbidden" ? "Semua kategori (tidak ada akses daftar)" : "Semua kategori"}</SelectItem>
          {categories.items.map((option) => (
            <SelectItem key={option.id} value={String(option.id)}>
              {option.name}
            </SelectItem>
          ))}
        </ToolbarSelect>
      </div>
    </div>
  )
}

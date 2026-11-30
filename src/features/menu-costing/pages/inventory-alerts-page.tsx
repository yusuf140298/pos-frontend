import { useCallback, type ReactNode } from "react"
import { ArrowUpRight, PackageX, TriangleAlert } from "lucide-react"
import { Link } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Skeleton } from "@/components/ui/skeleton"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { IncreasingCostCard, RecipeHealthCards } from "@/features/menu-costing/components/menu-performance"
import { currentMonth } from "@/features/menu-costing/lib/report-period"
import { describeRecipeError, formatPercent, formatRecipeQuantity } from "@/features/recipes/lib/recipe-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { inventoryReportService } from "@/services/inventory-report.service"
import { menuCostingService } from "@/services/menu-costing.service"
import { productService } from "@/services/product.service"
import type { StockReportFilters, StockStatus } from "@/types/inventory-report"

const LIMIT = 8

const stockFilters = (status: StockStatus): StockReportFilters & { page: number; per_page: number } => ({
  search: "",
  category_id: null,
  unit_id: null,
  is_active: true,
  stock_status: status,
  min_stock: null,
  max_stock: null,
  low_stock_threshold: null,
  sort_by: "stock",
  sort_direction: "asc",
  page: 1,
  per_page: LIMIT,
})

/**
 * Inventory warnings, every status coming from the backend: out-of-stock and low-stock products
 * (stock report, threshold from the server configuration), ingredient cost increases this month,
 * menus without a recipe and recipes with ingredients lacking a cost. Each part needs its own
 * permission and is hidden without it.
 */
export default function InventoryAlertsPage() {
  const { can } = useAuth()
  const canStock = can("inventory_reports.view")
  const canCosts = can("financial_ingredient_cost.view")
  const canMenuCost = can("financial_menu_cost.view")
  const canProducts = can("products.view")

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Inventori" title="Peringatan Bahan" description="Stok habis atau menipis, kenaikan harga bahan bulan ini, dan resep yang biayanya belum bisa dihitung." />

      <div className="grid gap-4 md:grid-cols-2">
        {canStock && <StockAlert status="OUT_OF_STOCK" title="Stok habis" />}
        {canProducts ? <MinimumStockAlert /> : canStock && <StockAlert status="LOW_STOCK" title="Stok menipis" />}
        {canCosts && <CostIncreaseAlert />}
        {canMenuCost && <IncreasingCostCard periodKey={JSON.stringify({ month: currentMonth() })} />}
        {canMenuCost && <RecipeHealthCards />}
      </div>

      {!canStock && !canCosts && !canMenuCost && !canProducts && <p className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">Akun Anda tidak memiliki izin untuk melihat peringatan apa pun di halaman ini.</p>}
    </div>
  )
}

function AlertCard({ title, icon: Icon, count, footer, children }: { title: string; icon: typeof PackageX; count?: number; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 shadow-soft">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Icon className="size-4 text-stone-400" aria-hidden="true" />
        {title}
        {count !== undefined && <span className={count > 0 ? "rounded-full bg-red-50 px-2 text-xs text-red-700" : "rounded-full bg-emerald-50 px-2 text-xs text-emerald-700"}>{count}</span>}
      </h2>
      <div className="mt-3 flex-1">{children}</div>
      {footer && <p className="mt-3 text-xs">{footer}</p>}
    </section>
  )
}

function StockAlert({ status, title }: { status: StockStatus; title: string }) {
  const load = useCallback((signal: AbortSignal) => inventoryReportService.stock(stockFilters(status), signal), [status])
  const { status: loadStatus, data, error } = useApiResource(load)
  const noThreshold = status === "LOW_STOCK" && data !== undefined && data.lowStockThreshold === null

  return (
    <AlertCard
      title={title}
      icon={status === "OUT_OF_STOCK" ? PackageX : TriangleAlert}
      count={noThreshold ? undefined : data?.meta.total}
      footer={
        <Link to={`/inventory-reports?tab=stock&status=${status}`} className="font-medium text-brand-dark hover:underline">
          Lihat laporan stok
        </Link>
      }
    >
      {loadStatus === "loading" ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : !data ? (
        <p className="text-sm text-red-700">{describeRecipeError(error, "Data stok tidak dapat dimuat.")}</p>
      ) : noThreshold ? (
        <p className="text-sm text-muted-foreground">Batas stok menipis belum diatur di server (INVENTORY_LOW_STOCK_THRESHOLD), jadi status menipis belum tersedia.</p>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-emerald-700">{status === "OUT_OF_STOCK" ? "Tidak ada barang aktif yang habis." : "Tidak ada barang yang menipis."}</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {data.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">
                {item.name} <span className="font-mono text-xs text-muted-foreground">{item.code}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatRecipeQuantity(item.stock)} {item.unit?.abbreviation}
              </span>
            </li>
          ))}
          {data.meta.total > data.items.length && <li className="text-xs text-muted-foreground">+{data.meta.total - data.items.length} barang lainnya</li>}
        </ul>
      )}
    </AlertCard>
  )
}

const loadIncreases = async (signal: AbortSignal) => (await menuCostingService.ingredientCosts({ product_id: null, category_id: null, page: 1, per_page: 20 }, signal)).items.filter((row) => (row.cost_change_percentage ?? 0) > 0)

/** This month's ingredient cost increases, largest first (server order). */
function CostIncreaseAlert() {
  const { status, data, error } = useApiResource(loadIncreases)

  return (
    <AlertCard
      title="Harga bahan naik bulan ini"
      icon={ArrowUpRight}
      count={data?.length}
      footer={
        <Link to="/ingredient-costs" className="font-medium text-brand-dark hover:underline">
          Lihat analisis harga bahan
        </Link>
      }
    >
      {status === "loading" ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : !data ? (
        <p className="text-sm text-red-700">{describeRecipeError(error, "Data harga bahan tidak dapat dimuat.")}</p>
      ) : data.length === 0 ? (
        <p className="text-sm text-emerald-700">Tidak ada kenaikan harga modal bahan bulan ini.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {data.slice(0, LIMIT).map((row) => (
            <li key={row.product_id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">{row.product_name}</span>
              <span className="shrink-0 tabular-nums">
                <span className="text-muted-foreground">{formatRupiah(row.current_average_cost)}</span> <span className="font-semibold text-red-700">+{formatPercent(row.cost_change_percentage)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </AlertCard>
  )
}

const loadMinimumStock = (signal: AbortSignal) =>
  productService.list(
    { search: "", inventory_type: "RAW_MATERIAL", low_stock: true, category_id: null, unit_id: null, is_active: true, min_price: null, max_price: null, sort_by: "stock", sort_direction: "asc", page: 1, per_page: LIMIT },
    signal,
  )

/** Raw materials at or below their own minimum stock (GET /master/inventory?low_stock=1). */
function MinimumStockAlert() {
  const { status, data, error } = useApiResource(loadMinimumStock)

  return (
    <AlertCard
      title="Stok di bawah minimum"
      icon={TriangleAlert}
      count={data?.meta.total}
      footer={
        <Link to="/products?type=RAW_MATERIAL&low_stock=1" className="font-medium text-brand-dark hover:underline">
          Lihat di Data Inventory
        </Link>
      }
    >
      {status === "loading" ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : !data ? (
        <p className="text-sm text-red-700">{describeRecipeError(error, "Data barang tidak dapat dimuat.")}</p>
      ) : data.items.length === 0 ? (
        <p className="text-sm text-emerald-700">Tidak ada bahan baku di bawah stok minimumnya. Atur stok minimum di Data Inventory.</p>
      ) : (
        <ul className="space-y-1.5 text-sm">
          {data.items.map((product) => (
            <li key={product.id} className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate">
                {product.name} <span className="font-mono text-xs text-muted-foreground">{product.code}</span>
              </span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold text-amber-700">{formatRecipeQuantity(product.stock)}</span>
                <span className="text-xs text-muted-foreground">
                  {" "}
                  / min. {formatRecipeQuantity(product.minimum_stock)} {product.unit?.abbreviation}
                </span>
              </span>
            </li>
          ))}
          {data.meta.total > data.items.length && <li className="text-xs text-muted-foreground">+{data.meta.total - data.items.length} barang lainnya</li>}
        </ul>
      )}
    </AlertCard>
  )
}

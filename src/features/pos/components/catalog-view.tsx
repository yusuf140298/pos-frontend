import { useState, type ReactNode } from "react"
import { BadgePercent, LayoutGrid, Package2, Plus, Settings2, UtensilsCrossed } from "lucide-react"

import { promotionBadge } from "@/features/pos/lib/pos-catalog"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { CatalogBundle, CatalogCategory, CatalogMenu } from "@/types/pos"

/** "all", "promo", "bundles" or a category id. */
export type CatalogFilter = "all" | "promo" | "bundles" | number

interface CategoryRailProps {
  categories: CatalogCategory[]
  value: CatalogFilter
  onChange: (value: CatalogFilter) => void
  promoCount: number
  bundleCount: number
}

/** Big vertical category buttons, as on fast-food POS screens. */
export function CategoryRail({ categories, value, onChange, promoCount, bundleCount }: CategoryRailProps) {
  return (
    <nav aria-label="Kategori menu" className="flex shrink-0 gap-2 overflow-x-auto p-2 scrollbar-none lg:w-32 lg:flex-col lg:overflow-x-hidden lg:overflow-y-auto lg:p-3">
      <RailButton isActive={value === "all"} onClick={() => onChange("all")} label="Semua" icon={<LayoutGrid className="size-6" aria-hidden="true" />} />
      {promoCount > 0 && (
        <RailButton isActive={value === "promo"} onClick={() => onChange("promo")} label="Promo" badge={promoCount} tone="promo" icon={<BadgePercent className="size-6" aria-hidden="true" />} />
      )}
      {bundleCount > 0 && (
        <RailButton isActive={value === "bundles"} onClick={() => onChange("bundles")} label="Paket Hemat" badge={bundleCount} tone="promo" icon={<Package2 className="size-6" aria-hidden="true" />} />
      )}
      {categories.map((category) => (
        <RailButton
          key={category.id}
          isActive={value === category.id}
          onClick={() => onChange(category.id)}
          label={category.name}
          disabled={category.orderable_menus_count === 0}
          icon={<CategoryImage src={category.image_url} />}
        />
      ))}
    </nav>
  )
}

function CategoryImage({ src }: { src: string | null }) {
  const [hasFailed, setHasFailed] = useState(false)

  return src && !hasFailed ? (
    <img src={src} alt="" className="size-10 rounded-lg object-cover" onError={() => setHasFailed(true)} />
  ) : (
    <UtensilsCrossed className="size-6" aria-hidden="true" />
  )
}

interface RailButtonProps {
  isActive: boolean
  onClick: () => void
  label: string
  icon: ReactNode
  badge?: number
  tone?: "promo"
  disabled?: boolean
}

function RailButton({ isActive, onClick, label, icon, badge, tone, disabled = false }: RailButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative flex w-24 shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-3 text-center text-xs leading-tight font-bold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full",
        isActive
          ? "bg-brand text-white shadow-brand"
          : tone === "promo"
            ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
            : "bg-card text-stone-700 ring-1 ring-border hover:bg-stone-100",
        disabled && "opacity-40",
      )}
    >
      {icon}
      <span className="line-clamp-2">{label}</span>
      {badge !== undefined && (
        <span className={cn("absolute top-1.5 right-1.5 min-w-5 rounded-full px-1.5 text-[10px] leading-5", isActive ? "bg-white text-brand-dark" : "bg-red-600 text-white")}>{badge}</span>
      )}
    </button>
  )
}

export function MenuTile({ menu, onSelect, disabled }: { menu: CatalogMenu; onSelect: (menu: CatalogMenu) => void; disabled: boolean }) {
  const [hasFailed, setHasFailed] = useState(false)
  // Automatic promotions first; a code promotion shows its code so the cashier can ask for it.
  const promotion = menu.promotions.find((item) => !item.requires_code) ?? menu.promotions.find((item) => item.requires_code)
  const hasOptions = menu.option_groups.some((group) => group.options.length > 0)

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(menu)}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-card text-left shadow-sm ring-1 ring-border transition-all outline-none hover:-translate-y-0.5 hover:shadow-md hover:ring-brand/40 focus-visible:ring-2 focus-visible:ring-ring active:translate-y-0 active:scale-[0.98] disabled:opacity-60"
    >
      <span className="relative block aspect-[4/3] w-full overflow-hidden bg-stone-100">
        {menu.image_url && !hasFailed ? (
          <img src={menu.image_url} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" onError={() => setHasFailed(true)} />
        ) : (
          <span className="flex size-full items-center justify-center">
            <UtensilsCrossed className="size-10 text-stone-300" aria-hidden="true" />
          </span>
        )}
        {promotion && (
          <span className={cn("absolute top-2 left-2 rounded-lg px-2 py-1 text-[11px] font-bold text-white shadow", promotion.requires_code ? "bg-stone-900/85" : "bg-red-600")}>
            {promotionBadge(promotion)}
            {promotion.requires_code && <span className="block font-mono text-[10px] font-semibold text-amber-300">Kode {promotion.code}</span>}
          </span>
        )}
        <span className="absolute right-2 bottom-2 flex size-9 items-center justify-center rounded-full bg-brand text-white shadow-brand transition-transform group-hover:scale-110">
          {hasOptions ? <Settings2 className="size-4" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
        </span>
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="line-clamp-2 text-sm leading-snug font-bold text-foreground">{menu.name}</span>
        <span className="mt-auto text-base font-extrabold text-brand-dark tabular-nums">{formatRupiah(menu.price)}</span>
      </span>
    </button>
  )
}

export function BundleTile({ bundle, onSelect, disabled }: { bundle: CatalogBundle; onSelect: (bundle: CatalogBundle) => void; disabled: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled || !bundle.is_orderable}
      onClick={() => onSelect(bundle)}
      className="group relative flex flex-col overflow-hidden rounded-2xl bg-linear-to-br from-amber-50 to-orange-100 text-left shadow-sm ring-1 ring-amber-200 transition-all outline-none hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.98] disabled:opacity-50"
    >
      <span className="flex -space-x-3 p-3 pb-0">
        {bundle.items.slice(0, 4).map((item) => (
          <span key={item.menu_id} className="flex size-14 items-center justify-center overflow-hidden rounded-xl bg-white ring-2 ring-amber-50">
            {item.image_url ? <img src={item.image_url} alt="" className="size-full object-cover" /> : <UtensilsCrossed className="size-6 text-stone-300" aria-hidden="true" />}
          </span>
        ))}
      </span>
      <span className="flex flex-1 flex-col gap-1 p-3">
        <span className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tracking-wide text-orange-700 uppercase">
          Paket hemat
          {bundle.requires_code && <span className="rounded bg-stone-900 px-1.5 py-0.5 font-mono tracking-normal text-amber-300 normal-case">Kode {bundle.code}</span>}
        </span>
        <span className="line-clamp-2 text-sm leading-snug font-bold text-foreground">{bundle.name}</span>
        <span className="line-clamp-2 text-xs text-stone-600">{bundle.items.map((item) => `${item.quantity}× ${item.menu_name}`).join(" + ")}</span>
        <span className="mt-auto flex items-baseline gap-2">
          <span className="text-base font-extrabold text-orange-800 tabular-nums">{formatRupiah(bundle.bundle_price)}</span>
          {bundle.saving > 0 && <span className="text-xs text-stone-500 line-through tabular-nums">{formatRupiah(bundle.normal_price)}</span>}
        </span>
        {!bundle.is_orderable && <span className="text-xs font-semibold text-red-600">Ada menu yang habis</span>}
      </span>
    </button>
  )
}

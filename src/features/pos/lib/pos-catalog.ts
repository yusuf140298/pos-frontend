import { formatRupiah } from "@/lib/currency"
import type { CatalogMenu, CatalogOptionGroup, CatalogPromotion } from "@/types/pos"

/** Short promo badge for a menu tile: "Diskon 20%", "Hemat Rp 5.000", "Beli 2 gratis 1", "Gratis". */
export function promotionBadge(promotion: CatalogPromotion): string {
  if (promotion.promotion_type === "BOGO") {
    return promotion.item_role === "GET" ? "Bisa gratis" : `Beli ${promotion.item_quantity ?? 1} gratis`
  }

  if (promotion.discount_type === "PERCENTAGE") {
    return `Diskon ${Number(promotion.discount_value ?? 0).toLocaleString("id-ID")}%`
  }

  return `Hemat ${formatRupiah(promotion.discount_value ?? 0)}`
}

/** Selected options of one cart line: option id → quantity. */
export type OptionSelection = Record<number, number>

/** Whether a menu must go through the options dialog (it has groups to choose from). */
export function hasOptions(menu: CatalogMenu): boolean {
  return menu.option_groups.some((group) => group.options.length > 0)
}

/** Required groups preselect their first options so a quick tap still makes a valid line. */
export function defaultSelection(menu: CatalogMenu): OptionSelection {
  const selection: OptionSelection = {}

  for (const group of menu.option_groups) {
    if (group.is_required) {
      for (const option of group.options.slice(0, group.min_select)) {
        selection[option.id] = 1
      }
    }
  }

  return selection
}

/** Can the menu be added with one tap: no groups, or only required groups with exactly one choice. */
export function canQuickAdd(menu: CatalogMenu): boolean {
  return menu.option_groups.every((group) => !group.is_required || group.options.length <= group.min_select)
}

export function chosenInGroup(group: CatalogOptionGroup, selection: OptionSelection): number {
  return group.options.filter((option) => selection[option.id]).length
}

/** Same rule as the backend: at least min_select when required, at most max_select. */
export function groupError(group: CatalogOptionGroup, selection: OptionSelection): string | null {
  const chosen = chosenInGroup(group, selection)

  if (group.is_required && chosen < Math.max(group.min_select, 1)) {
    return `Pilih minimal ${Math.max(group.min_select, 1)}`
  }

  if (group.max_select !== null && chosen > group.max_select) {
    return `Maksimal ${group.max_select}`
  }

  return null
}

/** Unit price of a line with its options (display only; the server computes the real total). */
export function linePreviewPrice(menu: CatalogMenu, selection: OptionSelection): number {
  const optionTotal = menu.option_groups.flatMap((group) => group.options).reduce((sum, option) => sum + option.additional_price * (selection[option.id] ?? 0), 0)

  return menu.price + optionTotal
}

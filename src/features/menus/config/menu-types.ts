import { CupSoda, ListPlus, Soup, Utensils, type LucideIcon } from "lucide-react"

import type { MenuOptionGroupType, MenuType } from "@/types/menu"

interface TypeDefinition<TValue extends string> {
  value: TValue
  /** Same wording as the backend enum's label(). */
  label: string
  description: string
  icon: LucideIcon
  badgeClassName: string
}

/** Display metadata for App\Enums\MenuType. */
export const menuTypes: TypeDefinition<MenuType>[] = [
  { value: "FOOD", label: "Makanan", description: "Hidangan yang dimakan.", icon: Soup, badgeClassName: "bg-orange-50 text-orange-700 ring-orange-200" },
  { value: "BEVERAGE", label: "Minuman", description: "Minuman panas atau dingin.", icon: CupSoda, badgeClassName: "bg-sky-50 text-sky-700 ring-sky-200" },
]

/** Display metadata for App\Enums\MenuOptionGroupType. */
export const optionGroupTypes: TypeDefinition<MenuOptionGroupType>[] = [
  {
    value: "ADD_ON",
    label: "Menu tambahan",
    description: "Ekstra yang bisa ditambahkan, berbayar atau gratis. Contoh: telur, keju, nasi.",
    icon: ListPlus,
    badgeClassName: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  {
    value: "CONDIMENT",
    label: "Menu pendukung",
    description: "Pelengkap hidangan. Contoh: sambal, saus tomat, acar.",
    icon: Utensils,
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
]

export function menuTypeDefinition(type: MenuType): TypeDefinition<MenuType> {
  return menuTypes.find((definition) => definition.value === type) ?? menuTypes[0]
}

export function optionGroupTypeDefinition(type: MenuOptionGroupType): TypeDefinition<MenuOptionGroupType> {
  return optionGroupTypes.find((definition) => definition.value === type) ?? optionGroupTypes[0]
}

export function isMenuType(value: string | null): value is MenuType {
  return menuTypes.some((definition) => definition.value === value)
}

export function isOptionGroupType(value: string | null): value is MenuOptionGroupType {
  return optionGroupTypes.some((definition) => definition.value === value)
}

/** Segments of the active-status filter (URL value "1" / "0" / none). */
export const statusSegments = [
  { value: null, label: "Semua" },
  { value: "1", label: "Aktif" },
  { value: "0", label: "Nonaktif" },
] as const

/** Reads ?active= as the API's boolean filter. */
export function readActiveFilter(value: string | null): boolean | null {
  return value === "1" ? true : value === "0" ? false : null
}

/** "Wajib · pilih 1", "Opsional · maks. 3", "Opsional · bebas". */
export function describeSelectionRule(group: { is_required: boolean; min_select: number; max_select: number | null }): string {
  const { is_required: isRequired, min_select: min, max_select: max } = group

  if (isRequired) {
    if (max === null) {
      return `Wajib · min. ${min}`
    }

    return min === max ? `Wajib · pilih ${min}` : `Wajib · pilih ${min}–${max}`
  }

  return max === null ? "Opsional · bebas" : `Opsional · maks. ${max}`
}

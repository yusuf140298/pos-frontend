import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { menuCategoryService, menuOptionGroupService } from "@/services/menu.service"
import type { MenuCategory, MenuOptionGroup } from "@/types/menu"

export interface OptionsState<TItem> {
  status: "loading" | "success" | "error" | "forbidden"
  items: TItem[]
  retry: () => void
}

/** The largest page the backend allows (per_page max:100), in display order. */
const ALL = { search: "", is_active: null, sort_by: "sort_order", sort_direction: "asc", page: 1, per_page: 100 } as const

function useGuardedList<TItem>(permission: string, load: (signal: AbortSignal) => Promise<TItem[]>): OptionsState<TItem> {
  const { can } = useAuth()
  const isAllowed = can(permission)
  const guardedLoad = useCallback(async (signal: AbortSignal) => (isAllowed ? load(signal) : []), [isAllowed, load])
  const { status, data, reload } = useApiResource(guardedLoad)

  return { status: isAllowed ? status : "forbidden", items: data ?? [], retry: () => void reload().catch(() => undefined) }
}

const loadCategories = async (signal: AbortSignal) => (await menuCategoryService.list({ ...ALL }, signal)).items
const loadOptionGroups = async (signal: AbortSignal) => (await menuOptionGroupService.list({ ...ALL, type: null }, signal)).items

/** Menu categories for filters and the menu form (needs menu_categories.view). */
export function useMenuCategoryOptions(): OptionsState<MenuCategory> {
  return useGuardedList("menu_categories.view", loadCategories)
}

/** Add-on / condiment groups that can be assigned to a menu (needs menu_option_groups.view). */
export function useOptionGroupOptions(): OptionsState<MenuOptionGroup> {
  return useGuardedList("menu_option_groups.view", loadOptionGroups)
}

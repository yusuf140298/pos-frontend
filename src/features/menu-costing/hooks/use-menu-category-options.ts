import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { menuCategoryService } from "@/services/menu.service"

/** Active menu categories for filters; empty without menu_categories.view. */
export function useMenuCategoryOptions() {
  const { can } = useAuth()
  const isAllowed = can("menu_categories.view")
  const load = useCallback(
    async (signal: AbortSignal) => (isAllowed ? (await menuCategoryService.list({ search: "", is_active: null, sort_by: "name", sort_direction: "asc", page: 1, per_page: 100 }, signal)).items : []),
    [isAllowed],
  )

  return useApiResource(load).data ?? []
}

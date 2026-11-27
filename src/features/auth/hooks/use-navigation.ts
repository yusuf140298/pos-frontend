import { useMemo } from "react"

import { isNavigationParent, navigationGroups, type NavigationGroup, type NavigationItem } from "@/config/navigation"
import { useAuth } from "@/features/auth/hooks/use-auth"

/**
 * Sidebar groups (and parents' children) filtered by the user's permissions. When the backend sends no
 * permission list, every item stays visible (see `canAccess`).
 */
export function useNavigation(): NavigationGroup[] {
  const { can } = useAuth()

  return useMemo(
    () =>
      navigationGroups
        .map((group) => ({
          ...group,
          // Children are filtered too; a parent without visible children disappears.
          items: group.items
            .map((item): NavigationItem | null => {
              if (!isNavigationParent(item)) {
                return can(item.permission) ? item : null
              }

              const children = item.children.filter((child) => can(child.permission))

              return children.length > 0 ? { ...item, children } : null
            })
            .filter((item): item is NavigationItem => item !== null),
        }))
        .filter((group) => group.items.length > 0),
    [can],
  )
}

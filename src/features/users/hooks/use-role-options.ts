import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { roleService } from "@/services/role.service"
import type { Role } from "@/types/role"

/** IndexRoleRequest allows up to 100 roles per page, sorted by name. */
const ALL_ROLES = { search: "", page: 1, per_page: 100 }

export interface RoleOptions {
  status: "loading" | "success" | "error" | "forbidden"
  items: Role[]
  retry: () => void
}

/** Roles for the user filters and the role picker. Needs role.view; otherwise "forbidden". */
export function useRoleOptions(): RoleOptions {
  const { can } = useAuth()
  const isAllowed = can("role.view")

  const load = useCallback(
    async (signal: AbortSignal) => (isAllowed ? (await roleService.list(ALL_ROLES, signal)).items : []),
    [isAllowed],
  )
  const { status, data, reload } = useApiResource(load)

  return {
    status: isAllowed ? status : "forbidden",
    items: data ?? [],
    retry: () => void reload().catch(() => undefined),
  }
}

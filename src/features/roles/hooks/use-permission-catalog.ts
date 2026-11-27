import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { roleService } from "@/services/role.service"

export interface PermissionCatalog {
  /** "forbidden" when the user lacks permission.view, so the full catalog cannot be listed. */
  status: "loading" | "success" | "error" | "forbidden"
  /** Every grantable permission name. */
  names: string[]
  retry: () => void
}

/** All permissions that can be granted to a role (GET /v1/master/permissions). */
export function usePermissionCatalog(): PermissionCatalog {
  const { can } = useAuth()
  const isAllowed = can("permission.view")

  const load = useCallback(
    async (signal: AbortSignal) => (isAllowed ? (await roleService.listPermissions(signal)).map((permission) => permission.name) : []),
    [isAllowed],
  )
  const { status, data, reload } = useApiResource(load)

  return {
    status: isAllowed ? status : "forbidden",
    names: data ?? [],
    retry: () => void reload().catch(() => undefined),
  }
}

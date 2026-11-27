import type { ReactNode } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"

interface PermissionGuardProps {
  /** Spatie permission name, e.g. "employee.view". */
  permission?: string
  /** Spatie role name. Checked in addition to `permission` when both are given. */
  role?: string
  fallback?: ReactNode
  children: ReactNode
}

/**
 * Renders children only when the current user passes the given checks.
 * UI convenience only: Laravel still authorizes every API request.
 */
export function PermissionGuard({ permission, role, fallback = null, children }: PermissionGuardProps) {
  const { can, hasRole } = useAuth()

  const isAllowed = can(permission) && (!role || hasRole(role))

  return <>{isAllowed ? children : fallback}</>
}

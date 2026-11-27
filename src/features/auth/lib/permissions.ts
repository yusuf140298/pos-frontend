import type { AuthUser } from "@/features/auth/types/auth.types"

/**
 * Client-side permission helpers.
 *
 * These only shape the UI (hide menus, swap content). They are NOT a security
 * boundary: every request is authorized again by Laravel (Spatie permission middleware).
 */

/** True when the backend sent a permission list for this user. */
export function hasPermissionData(user: AuthUser | null): boolean {
  return Array.isArray(user?.permissions)
}

export function hasPermission(user: AuthUser | null, permission: string): boolean {
  return user?.permissions?.includes(permission) ?? false
}

export function hasAnyPermission(user: AuthUser | null, permissions: readonly string[]): boolean {
  return permissions.some((permission) => hasPermission(user, permission))
}

export function hasRole(user: AuthUser | null, role: string): boolean {
  return user?.roles?.includes(role) ?? false
}

/**
 * Decides whether a UI element guarded by `permission` should be visible. Like the Spatie
 * middleware, "a|b" means any of them. When the backend did not send permissions at all,
 * fall back to showing it, because the server still enforces access on every request.
 */
export function canAccess(user: AuthUser | null, permission?: string): boolean {
  if (!permission || !hasPermissionData(user)) {
    return true
  }

  return permission.includes("|") ? hasAnyPermission(user, permission.split("|")) : hasPermission(user, permission)
}

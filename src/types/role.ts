/**
 * A role as returned by /v1/master/roles (App\Http\Resources\V1\Master\RoleResource).
 * The list and detail endpoints include `permissions` and `users_count`.
 */
export interface Role {
  id: number
  name: string
  guard_name: string
  /** True for "Super Admin": it cannot be renamed or deleted and bypasses every permission check. */
  is_protected: boolean
  users_count?: number
  /** Permission names, sorted. */
  permissions?: string[]
  created_at: string | null
  updated_at: string | null
}

/** A permission as returned by /v1/master/permissions (PermissionResource). */
export interface Permission {
  id: number
  name: string
  guard_name: string
  roles_count?: number
}

/** GET /v1/master/roles query (IndexRoleRequest). */
export interface RoleListParams {
  search: string
  page: number
  per_page: number
}

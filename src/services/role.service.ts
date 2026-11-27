import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Permission, Role, RoleListParams } from "@/types/role"

const ROLES_ENDPOINT = "/v1/master/roles"
const PERMISSIONS_ENDPOINT = "/v1/master/permissions"

/** IndexPermissionRequest allows up to 200 per page, enough for the whole catalog. */
const PERMISSION_CATALOG_PAGE_SIZE = 200

/**
 * Roles and permissions API (RoleController, RolePermissionController, PermissionController).
 * Callers show their own error messages, so the global 403 toast is skipped.
 */
const requestOptions = { skipErrorToast: true } as const

export const roleService = {
  async list(params: RoleListParams, signal?: AbortSignal): Promise<PaginatedResult<Role>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<Role>>(ROLES_ENDPOINT, {
      ...requestOptions,
      signal,
      params: { page: params.page, per_page: params.per_page, ...(search !== "" && { search }) },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  /** Creates a role, optionally with its permissions. Needs role.create. */
  async create(name: string, permissions: string[] = []): Promise<Role> {
    const response = await api.post<ApiSuccessResponse<Role>>(ROLES_ENDPOINT, { name, permissions }, requestOptions)

    return response.data.data
  },

  /** Renames a role (409 for the protected Super Admin role). Needs role.update. */
  async rename(id: number, name: string): Promise<Role> {
    const response = await api.put<ApiSuccessResponse<Role>>(`${ROLES_ENDPOINT}/${id}`, { name }, requestOptions)

    return response.data.data
  },

  /** Replaces the role's permissions with exactly this list. Needs role.update. */
  async syncPermissions(id: number, permissions: string[]): Promise<Role> {
    const response = await api.put<ApiSuccessResponse<Role>>(
      `${ROLES_ENDPOINT}/${id}/permissions`,
      { permissions },
      requestOptions,
    )

    return response.data.data
  },

  /** 409 when the role is protected or still assigned to users. Needs role.delete. */
  async remove(id: number): Promise<void> {
    await api.delete(`${ROLES_ENDPOINT}/${id}`, requestOptions)
  },

  /** Every permission that can be granted. Needs permission.view. */
  async listPermissions(signal?: AbortSignal): Promise<Permission[]> {
    const response = await api.get<ApiPaginatedResponse<Permission>>(PERMISSIONS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: { per_page: PERMISSION_CATALOG_PAGE_SIZE },
    })

    return response.data.data
  },
}

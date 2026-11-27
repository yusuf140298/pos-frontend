import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Permission } from "@/types/role"

const PERMISSIONS_ENDPOINT = "/v1/master/permissions"

export interface PermissionListParams {
  search: string
  page: number
  per_page: number
}

/**
 * Permission catalog API (PermissionController). Needs permission.view / create / update /
 * delete. System permissions (config/rbac.php) cannot be renamed or deleted (409).
 */
const requestOptions = { skipErrorToast: true } as const

export const permissionService = {
  async list(params: PermissionListParams, signal?: AbortSignal): Promise<PaginatedResult<Permission>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<Permission>>(PERMISSIONS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: { page: params.page, per_page: params.per_page, ...(search !== "" && { search }) },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async create(name: string): Promise<Permission> {
    const response = await api.post<ApiSuccessResponse<Permission>>(PERMISSIONS_ENDPOINT, { name }, requestOptions)

    return response.data.data
  },

  async rename(id: number, name: string): Promise<Permission> {
    const response = await api.put<ApiSuccessResponse<Permission>>(`${PERMISSIONS_ENDPOINT}/${id}`, { name }, requestOptions)

    return response.data.data
  },

  /** Removes it from every role that has it. */
  async remove(id: number): Promise<void> {
    await api.delete(`${PERMISSIONS_ENDPOINT}/${id}`, requestOptions)
  },
}

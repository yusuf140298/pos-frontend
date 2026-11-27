import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { CreateUserPayload, ManagedUser, UpdateUserPayload, UserListParams } from "@/types/user"

const USERS_ENDPOINT = "/v1/master/users"

/**
 * User account API (Laravel UserController). Needs user.view / create / update / delete;
 * changing roles also needs user.assign_role. Super Admin accounts can only be managed by a
 * Super Admin (403 otherwise). Callers show their own error messages.
 */
const requestOptions = { skipErrorToast: true } as const

export const userService = {
  async list(params: UserListParams, signal?: AbortSignal): Promise<PaginatedResult<ManagedUser>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<ManagedUser>>(USERS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        ...(search !== "" && { search }),
        ...(params.role && { role: params.role }),
        ...(params.status && { status: params.status }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async create(payload: CreateUserPayload): Promise<ManagedUser> {
    const response = await api.post<ApiSuccessResponse<ManagedUser>>(USERS_ENDPOINT, payload, requestOptions)

    return response.data.data
  },

  /** A new password revokes every login token of that account. */
  async update(id: number, payload: UpdateUserPayload): Promise<ManagedUser> {
    const response = await api.put<ApiSuccessResponse<ManagedUser>>(`${USERS_ENDPOINT}/${id}`, payload, requestOptions)

    return response.data.data
  },

  /** 409 for your own account or the last Super Admin. */
  async remove(id: number): Promise<void> {
    await api.delete(`${USERS_ENDPOINT}/${id}`, requestOptions)
  },
}

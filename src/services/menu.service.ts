import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type {
  Menu,
  MenuCategory,
  MenuCategoryPayload,
  MenuIndexParams,
  MenuListParams,
  MenuOption,
  MenuOptionGroup,
  MenuOptionGroupListParams,
  MenuOptionGroupPayload,
  MenuOptionPayload,
  MenuPayload,
} from "@/types/menu"

const MASTER = "/v1/master"
/** Image uploads may take longer than a normal request. */
const UPLOAD_TIMEOUT_MS = 60_000

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

function listQuery(params: MenuListParams): Record<string, string | number> {
  const search = params.search.trim()

  return {
    page: params.page,
    per_page: params.per_page,
    sort_by: params.sort_by,
    sort_direction: params.sort_direction,
    ...(search !== "" && { search }),
    ...(params.is_active !== null && { is_active: params.is_active ? 1 : 0 }),
  }
}

/** Multipart body: booleans as 1/0, null as "" (ConvertEmptyStringsToNull turns it into null). */
function toFormData(payload: object, image: File | null): FormData {
  const formData = new FormData()

  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === "boolean") {
      formData.append(key, value ? "1" : "0")
    } else {
      formData.append(key, value === null || value === undefined ? "" : String(value))
    }
  }

  if (image) {
    formData.append("image", image)
  }

  return formData
}

async function getList<TItem>(url: string, params: Record<string, string | number>, signal?: AbortSignal): Promise<PaginatedResult<TItem>> {
  const response = await api.get<ApiPaginatedResponse<TItem>>(url, { ...requestOptions, signal, params })

  return { items: response.data.data, meta: response.data.meta }
}

/**
 * CRUD of a record with an image: created in one multipart request, updated as JSON, and the
 * image changed through POST/DELETE {id}/image (the update endpoint refuses an image).
 */
function imageResource<TRecord, TPayload extends object>(endpoint: string) {
  return {
    async get(id: number, signal?: AbortSignal): Promise<TRecord> {
      return (await api.get<ApiSuccessResponse<TRecord>>(`${endpoint}/${id}`, { ...requestOptions, signal })).data.data
    },
    async create(payload: TPayload, image: File | null): Promise<TRecord> {
      const response = await api.post<ApiSuccessResponse<TRecord>>(endpoint, toFormData(payload, image), { ...requestOptions, timeout: UPLOAD_TIMEOUT_MS })

      return response.data.data
    },
    async update(id: number, payload: Partial<TPayload>): Promise<TRecord> {
      return (await api.put<ApiSuccessResponse<TRecord>>(`${endpoint}/${id}`, payload, requestOptions)).data.data
    },
    async uploadImage(id: number, image: File): Promise<TRecord> {
      const response = await api.post<ApiSuccessResponse<TRecord>>(`${endpoint}/${id}/image`, toFormData({}, image), {
        ...requestOptions,
        timeout: UPLOAD_TIMEOUT_MS,
      })

      return response.data.data
    },
    async removeImage(id: number): Promise<TRecord> {
      return (await api.delete<ApiSuccessResponse<TRecord>>(`${endpoint}/${id}/image`, requestOptions)).data.data
    },
    /** 409 while the record is still in use. */
    async remove(id: number): Promise<void> {
      await api.delete(`${endpoint}/${id}`, requestOptions)
    },
  }
}

export type ImageResourceService<TRecord, TPayload extends object> = ReturnType<typeof imageResource<TRecord, TPayload>>

/** menu_categories.*; the image endpoints need menu_categories.update. Delete: 409 while it has menus. */
export const menuCategoryService = {
  ...imageResource<MenuCategory, MenuCategoryPayload>(`${MASTER}/menu-categories`),
  list: (params: MenuListParams, signal?: AbortSignal) => getList<MenuCategory>(`${MASTER}/menu-categories`, listQuery(params), signal),
}

/** menus.*; assigning option groups needs menus.manage_option_groups. */
export const menuService = {
  ...imageResource<Menu, MenuPayload>(`${MASTER}/menus`),
  list: (params: MenuIndexParams, signal?: AbortSignal) =>
    getList<Menu>(
      `${MASTER}/menus`,
      {
        ...listQuery(params),
        ...(params.menu_category_id !== null && { menu_category_id: params.menu_category_id }),
        ...(params.menu_type !== null && { menu_type: params.menu_type }),
        ...(params.is_available !== null && { is_available: params.is_available ? 1 : 0 }),
      },
      signal,
    ),

  /** Replaces the menu's groups, in this order. Only active groups are accepted. */
  async syncOptionGroups(id: number, optionGroupIds: number[]): Promise<MenuOptionGroup[]> {
    const response = await api.put<ApiSuccessResponse<MenuOptionGroup[]>>(`${MASTER}/menus/${id}/option-groups`, { option_group_ids: optionGroupIds }, requestOptions)

    return response.data.data
  },
}

/** menu_option_groups.*. Delete: 409 while menus use the group. */
export const menuOptionGroupService = {
  list: (params: MenuOptionGroupListParams, signal?: AbortSignal) =>
    getList<MenuOptionGroup>(`${MASTER}/menu-option-groups`, { ...listQuery(params), ...(params.type !== null && { type: params.type }) }, signal),

  /** Includes the options and the options / menus counts. */
  async get(id: number, signal?: AbortSignal): Promise<MenuOptionGroup> {
    return (await api.get<ApiSuccessResponse<MenuOptionGroup>>(`${MASTER}/menu-option-groups/${id}`, { ...requestOptions, signal })).data.data
  },
  async create(payload: MenuOptionGroupPayload): Promise<MenuOptionGroup> {
    return (await api.post<ApiSuccessResponse<MenuOptionGroup>>(`${MASTER}/menu-option-groups`, payload, requestOptions)).data.data
  },
  async update(id: number, payload: Partial<MenuOptionGroupPayload>): Promise<MenuOptionGroup> {
    return (await api.put<ApiSuccessResponse<MenuOptionGroup>>(`${MASTER}/menu-option-groups/${id}`, payload, requestOptions)).data.data
  },
  async remove(id: number): Promise<void> {
    await api.delete(`${MASTER}/menu-option-groups/${id}`, requestOptions)
  },
}

/** menu_options.*, always through their own group. */
export const menuOptionService = {
  async create(groupId: number, payload: MenuOptionPayload): Promise<MenuOption> {
    return (await api.post<ApiSuccessResponse<MenuOption>>(`${MASTER}/menu-option-groups/${groupId}/options`, payload, requestOptions)).data.data
  },
  async update(groupId: number, id: number, payload: Partial<MenuOptionPayload>): Promise<MenuOption> {
    return (await api.put<ApiSuccessResponse<MenuOption>>(`${MASTER}/menu-option-groups/${groupId}/options/${id}`, payload, requestOptions)).data.data
  },
  async remove(groupId: number, id: number): Promise<void> {
    await api.delete(`${MASTER}/menu-option-groups/${groupId}/options/${id}`, requestOptions)
  },
}

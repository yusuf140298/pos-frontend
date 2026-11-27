import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Employee, EmployeeListParams, EmployeePayload, EmployeePhotoChange } from "@/types/employee"

const EMPLOYEES_ENDPOINT = "/v1/master/employees"

/**
 * Employee API (Laravel EmployeeController). Needs employee.view / create / update / delete.
 * Callers show their own error messages, so the global 403 toast is skipped.
 */
const requestOptions = { skipErrorToast: true } as const

/** Uploads can take longer than regular JSON requests on slow connections. */
const UPLOAD_TIMEOUT_MS = 60_000

function toFormData(payload: EmployeePayload, photo: EmployeePhotoChange): FormData {
  const formData = new FormData()

  for (const [key, value] of Object.entries(payload)) {
    // An empty value clears a nullable field (ConvertEmptyStringsToNull turns it into null).
    formData.append(key, value === null ? "" : String(value))
  }

  if (photo.kind === "replace") {
    formData.append("photo", photo.file)
  } else if (photo.kind === "remove") {
    formData.append("remove_photo", "1")
  }

  return formData
}

export const employeeService = {
  async list(params: EmployeeListParams, signal?: AbortSignal): Promise<PaginatedResult<Employee>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<Employee>>(EMPLOYEES_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.status && { status: params.status }),
        ...(params.position_id && { position_id: params.position_id }),
        ...(params.job_title_id && { job_title_id: params.job_title_id }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  /** Detail with position, job title and the linked user account. */
  async get(id: number, signal?: AbortSignal): Promise<Employee> {
    const response = await api.get<ApiSuccessResponse<Employee>>(`${EMPLOYEES_ENDPOINT}/${id}`, { ...requestOptions, signal })

    return response.data.data
  },

  async create(payload: EmployeePayload, photo: EmployeePhotoChange): Promise<Employee> {
    const response = await api.post<ApiSuccessResponse<Employee>>(EMPLOYEES_ENDPOINT, toFormData(payload, photo), {
      ...requestOptions,
      timeout: UPLOAD_TIMEOUT_MS,
    })

    return response.data.data
  },

  /**
   * PHP only parses multipart bodies of POST requests, so the update is sent as POST with
   * Laravel's `_method=PUT` override (the same request the backend feature tests make).
   */
  async update(id: number, payload: EmployeePayload, photo: EmployeePhotoChange): Promise<Employee> {
    const formData = toFormData(payload, photo)
    formData.append("_method", "PUT")

    const response = await api.post<ApiSuccessResponse<Employee>>(`${EMPLOYEES_ENDPOINT}/${id}`, formData, {
      ...requestOptions,
      timeout: UPLOAD_TIMEOUT_MS,
    })

    return response.data.data
  },

  /** Soft delete. Rejects with status 409 while the employee still has a user account. */
  async remove(id: number): Promise<void> {
    await api.delete(`${EMPLOYEES_ENDPOINT}/${id}`, requestOptions)
  },
}

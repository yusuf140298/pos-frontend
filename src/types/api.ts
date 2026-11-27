/**
 * Mirrors the JSON envelope returned by the Laravel API (App\Http\Responses\ApiResponse).
 */
export interface ApiSuccessResponse<TData = unknown> {
  success: true
  message: string
  data: TData
}

export interface ApiErrorResponse {
  success: false
  message: string
  data: null
  errors?: Record<string, string[]>
}

/**
 * Normalized error rejected by the Axios response interceptor.
 */
export interface ApiError {
  readonly isApiError: true
  /** HTTP status, or null for network errors / timeouts. */
  status: number | null
  message: string
  errors: Record<string, string[]>
  /** Seconds from the Retry-After header (429), when the browser can read it. */
  retryAfterSeconds: number | null
}

export function isApiError(value: unknown): value is ApiError {
  return typeof value === "object" && value !== null && (value as ApiError).isApiError === true
}

/** Pagination info of a list response (ApiResponse::paginated → meta). */
export interface PaginationMeta {
  current_page: number
  per_page: number
  total: number
  last_page: number
}

export interface ApiPaginatedResponse<TItem = unknown> extends ApiSuccessResponse<TItem[]> {
  meta: PaginationMeta
}

/** A page of items plus its pagination info. */
export interface PaginatedResult<TItem> {
  items: TItem[]
  meta: PaginationMeta
}

/** Wraps anything thrown by a request into an ApiError (non-API errors get a generic message). */
export function asApiError(error: unknown): ApiError {
  return isApiError(error)
    ? error
    : { isApiError: true, status: null, message: "Terjadi kesalahan tak terduga.", errors: {}, retryAfterSeconds: null }
}

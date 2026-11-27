import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type {
  CartLineInput,
  Promotion,
  PromotionCalculation,
  PromotionCodeValidation,
  PromotionListParams,
  PromotionPayload,
  PromotionPerformance,
  PromotionReportFilters,
  PromotionSummary,
  PromotionUsage,
} from "@/types/promotion"

const ENDPOINT = "/v1/promotions"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

const scopePaths = { all: "", running: "/active", available: "/available" } as const

function reportQuery(filters: PromotionReportFilters): Record<string, string> {
  return {
    ...(filters.start_date && { start_date: filters.start_date }),
    ...(filters.end_date && { end_date: filters.end_date }),
    ...(filters.promotion_type && { promotion_type: filters.promotion_type }),
  }
}

/**
 * Promotions on sales menus (PromotionController, PromotionCalculationController,
 * PromotionReportController). Viewing and the calculate / validate previews need
 * promotion.view; the status switch promotion.manage; usages and reports promotion.report.
 */
export const promotionService = {
  async list(params: PromotionListParams, signal?: AbortSignal): Promise<PaginatedResult<Promotion>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<Promotion>>(`${ENDPOINT}${scopePaths[params.scope]}`, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.promotion_type && { promotion_type: params.promotion_type }),
        ...(params.is_active !== null && { is_active: params.is_active ? 1 : 0 }),
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  /** With items (and their menus), conditions, schedules and the creator. */
  async get(id: number, signal?: AbortSignal): Promise<Promotion> {
    return (await api.get<ApiSuccessResponse<Promotion>>(`${ENDPOINT}/${id}`, { ...requestOptions, signal })).data.data
  },

  async create(payload: PromotionPayload): Promise<Promotion> {
    return (await api.post<ApiSuccessResponse<Promotion>>(ENDPOINT, payload, requestOptions)).data.data
  },

  async update(id: number, payload: Partial<PromotionPayload>): Promise<Promotion> {
    return (await api.put<ApiSuccessResponse<Promotion>>(`${ENDPOINT}/${id}`, payload, requestOptions)).data.data
  },

  async setStatus(id: number, isActive: boolean): Promise<Promotion> {
    return (await api.patch<ApiSuccessResponse<Promotion>>(`${ENDPOINT}/${id}/status`, { is_active: isActive }, requestOptions)).data.data
  },

  /** 409 once the promotion has recorded usages. */
  async remove(id: number): Promise<void> {
    await api.delete(`${ENDPOINT}/${id}`, requestOptions)
  },

  async usages(id: number, page: number, perPage: number, signal?: AbortSignal): Promise<PaginatedResult<PromotionUsage>> {
    const response = await api.get<ApiPaginatedResponse<PromotionUsage>>(`${ENDPOINT}/${id}/usages`, { ...requestOptions, signal, params: { page, per_page: perPage } })

    return { items: response.data.data, meta: response.data.meta }
  },

  /** Preview only: never records a usage. Prices come from the server. */
  async calculate(items: CartLineInput[], promotionCode: string | null, signal?: AbortSignal): Promise<PromotionCalculation> {
    const response = await api.post<ApiSuccessResponse<PromotionCalculation>>(
      `${ENDPOINT}/calculate`,
      { items, ...(promotionCode && { promotion_code: promotionCode }) },
      { ...requestOptions, signal },
    )

    return response.data.data
  },

  async validateCode(items: CartLineInput[], promotionCode: string): Promise<PromotionCodeValidation> {
    return (await api.post<ApiSuccessResponse<PromotionCodeValidation>>(`${ENDPOINT}/validate`, { items, promotion_code: promotionCode }, requestOptions)).data.data
  },

  async summary(filters: PromotionReportFilters, signal?: AbortSignal): Promise<PromotionSummary> {
    return (await api.get<ApiSuccessResponse<PromotionSummary>>(`${ENDPOINT}/reports/summary`, { ...requestOptions, signal, params: reportQuery(filters) })).data.data
  },

  async performance(
    params: PromotionReportFilters & { sort_by: string; sort_direction: "asc" | "desc"; page: number; per_page: number },
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PromotionPerformance>> {
    const response = await api.get<ApiPaginatedResponse<PromotionPerformance>>(`${ENDPOINT}/reports/performance`, {
      ...requestOptions,
      signal,
      params: { ...reportQuery(params), sort_by: params.sort_by, sort_direction: params.sort_direction, page: params.page, per_page: params.per_page },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async mostUsed(filters: PromotionReportFilters, limit: number, signal?: AbortSignal): Promise<PromotionPerformance[]> {
    return (await api.get<ApiSuccessResponse<PromotionPerformance[]>>(`${ENDPOINT}/reports/most-used`, { ...requestOptions, signal, params: { ...reportQuery(filters), limit } })).data.data
  },
}

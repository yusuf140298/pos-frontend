import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult, PaginationMeta } from "@/types/api"
import type {
  CreateStockInPayload,
  CreateStockAdjustmentPayload,
  CreateStockOutPayload,
  InventoryProduct,
  InventoryProductListParams,
  StockAdjustment,
  StockAdjustmentListParams,
  StockCardParams,
  StockCardSummary,
  StockMovement,
  StockIn,
  StockInListParams,
  StockOut,
  StockOutListParams,
} from "@/types/inventory"

const STOCK_INS_ENDPOINT = "/v1/inventory/stock-ins"
const STOCK_OUTS_ENDPOINT = "/v1/inventory/stock-outs"
const STOCK_ADJUSTMENTS_ENDPOINT = "/v1/inventory/stock-adjustments"
const PRODUCTS_ENDPOINT = "/v1/inventory/products"

/**
 * Inventory API (StockInController, StockOutController, InventoryProductController). Listing
 * and showing need stock_ins.view / stock_outs.view; recording needs the matching .create, and
 * the product picker either one. Documents cannot be changed or deleted. Callers show their
 * own error messages.
 */
const requestOptions = { skipErrorToast: true } as const

export interface CreateStockInResult {
  stockIn: StockIn
  /** False when the server returned a stock-in already recorded with the same Idempotency-Key. */
  wasCreated: boolean
}

export interface CreateStockOutResult {
  stockOut: StockOut
  /** False when the server returned a stock-out already recorded with the same Idempotency-Key. */
  wasCreated: boolean
}

export interface CreateStockAdjustmentResult {
  stockAdjustment: StockAdjustment
  /** False when the server returned an adjustment already recorded with the same Idempotency-Key. */
  wasCreated: boolean
}

export interface StockCard {
  product: InventoryProduct
  summary: StockCardSummary
  movements: StockMovement[]
  meta: PaginationMeta
}

export const inventoryService = {
  async listStockIns(params: StockInListParams, signal?: AbortSignal): Promise<PaginatedResult<StockIn>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<StockIn>>(STOCK_INS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
        ...(params.created_by && { created_by: params.created_by }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async getStockIn(id: number, signal?: AbortSignal): Promise<StockIn> {
    const response = await api.get<ApiSuccessResponse<StockIn>>(`${STOCK_INS_ENDPOINT}/${id}`, { ...requestOptions, signal })

    return response.data.data
  },

  /**
   * Records the stock-in and raises the stock. Send the same `idempotencyKey` when retrying
   * the same submission so the stock is never added twice.
   */
  async createStockIn(payload: CreateStockInPayload, idempotencyKey: string): Promise<CreateStockInResult> {
    const response = await api.post<ApiSuccessResponse<StockIn>>(STOCK_INS_ENDPOINT, payload, {
      ...requestOptions,
      headers: { "Idempotency-Key": idempotencyKey },
    })

    return { stockIn: response.data.data, wasCreated: response.status === 201 }
  },

  async listStockOuts(params: StockOutListParams, signal?: AbortSignal): Promise<PaginatedResult<StockOut>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<StockOut>>(STOCK_OUTS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
        ...(params.created_by && { created_by: params.created_by }),
        ...(params.purpose && { purpose: params.purpose }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async getStockOut(id: number, signal?: AbortSignal): Promise<StockOut> {
    const response = await api.get<ApiSuccessResponse<StockOut>>(`${STOCK_OUTS_ENDPOINT}/${id}`, { ...requestOptions, signal })

    return response.data.data
  },

  /**
   * Records the stock-out and lowers the stock (refused with 422 when a quantity exceeds the
   * stock). Send the same `idempotencyKey` when retrying the same submission.
   */
  async createStockOut(payload: CreateStockOutPayload, idempotencyKey: string): Promise<CreateStockOutResult> {
    const response = await api.post<ApiSuccessResponse<StockOut>>(STOCK_OUTS_ENDPOINT, payload, {
      ...requestOptions,
      headers: { "Idempotency-Key": idempotencyKey },
    })

    return { stockOut: response.data.data, wasCreated: response.status === 201 }
  },

  async listStockAdjustments(params: StockAdjustmentListParams, signal?: AbortSignal): Promise<PaginatedResult<StockAdjustment>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<StockAdjustment>>(STOCK_ADJUSTMENTS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
        ...(params.created_by && { created_by: params.created_by }),
        ...(params.adjustment_type && { adjustment_type: params.adjustment_type }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async getStockAdjustment(id: number, signal?: AbortSignal): Promise<StockAdjustment> {
    const response = await api.get<ApiSuccessResponse<StockAdjustment>>(`${STOCK_ADJUSTMENTS_ENDPOINT}/${id}`, { ...requestOptions, signal })

    return response.data.data
  },

  /**
   * Records a stock count: each line sends the counted (actual) stock and the server sets the
   * product to it. Needs stock_adjustments.create. Retry with the same `idempotencyKey`.
   */
  async createStockAdjustment(payload: CreateStockAdjustmentPayload, idempotencyKey: string): Promise<CreateStockAdjustmentResult> {
    const response = await api.post<ApiSuccessResponse<StockAdjustment>>(STOCK_ADJUSTMENTS_ENDPOINT, payload, {
      ...requestOptions,
      headers: { "Idempotency-Key": idempotencyKey },
    })

    return { stockAdjustment: response.data.data, wasCreated: response.status === 201 }
  },

  /** Ledger of one product for a period (needs stock_card.view). The summary covers the whole period. */
  async getStockCard(productId: number, params: StockCardParams, signal?: AbortSignal): Promise<StockCard> {
    const response = await api.get<ApiSuccessResponse<Omit<StockCard, "meta">> & { meta: PaginationMeta }>(`/v1/inventory/stock-card/${productId}`, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_direction: params.sort_direction,
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
        ...(params.movement_type && { movement_type: params.movement_type }),
      },
    })

    return { ...response.data.data, meta: response.data.meta }
  },

  async listProducts(params: InventoryProductListParams, signal?: AbortSignal): Promise<PaginatedResult<InventoryProduct>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<InventoryProduct>>(PRODUCTS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        ...(search !== "" && { search }),
        ...(params.category_id && { category_id: params.category_id }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },
}

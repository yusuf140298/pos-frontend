import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type {
  CartItemInput,
  PaymentOptions,
  PaymentResult,
  PosCatalog,
  PosOrderType,
  PosPaymentMethod,
  PosQueueStatus,
  PosTransaction,
  PosTransactionListParams,
  PrintableDocument,
  QueueBoard,
} from "@/types/pos"

const POS = "/v1/pos"
/** The largest catalog page the backend allows. */
const CATALOG_PAGE_SIZE = 100
/** QRIS creation calls the payment provider. */
const PAYMENT_TIMEOUT_MS = 45_000

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

const data = <T>(response: { data: ApiSuccessResponse<T> }) => response.data.data

/**
 * Point of sale (PosCatalogController, PosCartController, PosTransactionController,
 * PosPaymentController, PosQueueController). Prices, promotions and totals are always
 * computed by the server; the client only sends menu ids, quantities and option ids.
 */
export const posService = {
  /** Every page of the catalog merged (orderable menus only), so filtering is instant. */
  async catalog(signal?: AbortSignal): Promise<PosCatalog> {
    const first = await api.get<ApiSuccessResponse<PosCatalog> & { meta: { last_page: number } }>(`${POS}/catalog`, {
      ...requestOptions,
      signal,
      params: { per_page: CATALOG_PAGE_SIZE, page: 1 },
    })
    const catalog = first.data.data

    for (let page = 2; page <= first.data.meta.last_page; page += 1) {
      const next = await api.get<ApiSuccessResponse<PosCatalog>>(`${POS}/catalog`, { ...requestOptions, signal, params: { per_page: CATALOG_PAGE_SIZE, page } })
      catalog.sections.REGULAR_MENUS.push(...next.data.data.sections.REGULAR_MENUS)
    }

    return catalog
  },

  async createCart(orderType: PosOrderType | null, tableId: number | null): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/carts`, { order_type: orderType, table_id: tableId }, requestOptions))
  },

  async getTransaction(id: number, signal?: AbortSignal): Promise<PosTransaction> {
    return data(await api.get<ApiSuccessResponse<PosTransaction>>(`${POS}/transactions/${id}`, { ...requestOptions, signal }))
  },

  /** Only a draft without a transaction number can be deleted; otherwise cancel it. */
  async deleteCart(id: number): Promise<void> {
    await api.delete(`${POS}/carts/${id}`, requestOptions)
  },

  async addItem(cartId: number, item: CartItemInput): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/carts/${cartId}/items`, item, requestOptions))
  },

  async updateItem(cartId: number, itemId: number, changes: Partial<CartItemInput>): Promise<PosTransaction> {
    return data(await api.patch<ApiSuccessResponse<PosTransaction>>(`${POS}/carts/${cartId}/items/${itemId}`, changes, requestOptions))
  },

  async removeItem(cartId: number, itemId: number): Promise<PosTransaction> {
    return data(await api.delete<ApiSuccessResponse<PosTransaction>>(`${POS}/carts/${cartId}/items/${itemId}`, requestOptions))
  },

  /** Applies (or clears, with null) the promotion code and prices the cart again. */
  async recalculate(cartId: number, promotionCode: string | null): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/carts/${cartId}/recalculate`, { promotion_code: promotionCode }, requestOptions))
  },

  async setOrderType(cartId: number, orderType: PosOrderType, tableId: number | null): Promise<PosTransaction> {
    return data(await api.patch<ApiSuccessResponse<PosTransaction>>(`${POS}/carts/${cartId}/order-type`, { order_type: orderType, table_id: tableId }, requestOptions))
  },

  /** DRAFT → PENDING_PAYMENT with a transaction number and final prices. */
  async checkout(id: number): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/transactions/${id}/checkout`, {}, requestOptions))
  },

  /** PENDING_PAYMENT → DRAFT (no pending payment allowed). */
  async reopen(id: number): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/transactions/${id}/reopen`, {}, requestOptions))
  },

  async cancel(id: number, reason: string): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/transactions/${id}/cancel`, { reason }, requestOptions))
  },

  async refund(id: number, reason: string): Promise<PosTransaction> {
    return data(await api.post<ApiSuccessResponse<PosTransaction>>(`${POS}/transactions/${id}/refund`, { reason }, requestOptions))
  },

  async listTransactions(params: PosTransactionListParams, signal?: AbortSignal): Promise<PaginatedResult<PosTransaction>> {
    const search = params.search.trim()
    const response = await api.get<ApiPaginatedResponse<PosTransaction>>(`${POS}/transactions`, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        ...(search !== "" && { search }),
        ...(params.status && { status: params.status }),
        ...(params.start_date && { start_date: params.start_date }),
        ...(params.end_date && { end_date: params.end_date }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async paymentOptions(id: number, signal?: AbortSignal): Promise<PaymentOptions> {
    return data(await api.get<ApiSuccessResponse<PaymentOptions>>(`${POS}/transactions/${id}/payment-options`, { ...requestOptions, signal }))
  },

  /** CASH settles at once; QRIS and DEBIT start a pending attempt. */
  async pay(id: number, method: PosPaymentMethod, details: { amount_received?: string; payment_reference?: string }): Promise<PaymentResult> {
    return data(
      await api.post<ApiSuccessResponse<PaymentResult>>(`${POS}/transactions/${id}/payments`, { payment_method: method, ...details }, { ...requestOptions, timeout: PAYMENT_TIMEOUT_MS }),
    )
  },

  /** Stored status (a webhook may have marked it paid). Never contacts the provider. */
  async getPayment(paymentId: number, signal?: AbortSignal): Promise<PaymentResult> {
    return data(await api.get<ApiSuccessResponse<PaymentResult>>(`${POS}/payments/${paymentId}`, { ...requestOptions, signal }))
  },

  /** DEBIT: manual confirmation (pos.payment_confirm). QRIS: asks the provider for the status. */
  async confirmPayment(paymentId: number, paymentReference?: string): Promise<PaymentResult> {
    return data(
      await api.post<ApiSuccessResponse<PaymentResult>>(`${POS}/payments/${paymentId}/confirm`, paymentReference ? { payment_reference: paymentReference } : {}, {
        ...requestOptions,
        timeout: PAYMENT_TIMEOUT_MS,
      }),
    )
  },

  async cancelPayment(paymentId: number, reason?: string): Promise<PaymentResult> {
    return data(await api.post<ApiSuccessResponse<PaymentResult>>(`${POS}/payments/${paymentId}/cancel`, reason ? { reason } : {}, requestOptions))
  },

  async receipt(id: number, paper: string): Promise<PrintableDocument> {
    return data(await api.get<ApiSuccessResponse<PrintableDocument>>(`${POS}/transactions/${id}/receipt`, { ...requestOptions, params: { paper } }))
  },

  async orderTicket(id: number, paper: string): Promise<PrintableDocument> {
    return data(await api.get<ApiSuccessResponse<PrintableDocument>>(`${POS}/transactions/${id}/order-ticket`, { ...requestOptions, params: { paper } }))
  },

  async queueBoard(signal?: AbortSignal): Promise<QueueBoard> {
    return data(await api.get<ApiSuccessResponse<QueueBoard>>(`${POS}/queues/current`, { ...requestOptions, signal }))
  },

  async updateQueue(queueId: number, status: Extract<PosQueueStatus, "CALLED" | "COMPLETED">): Promise<void> {
    await api.patch(`${POS}/queues/${queueId}/status`, { queue_status: status }, requestOptions)
  },
}

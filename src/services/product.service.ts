import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult } from "@/types/api"
import type { Product, ProductListParams, ProductPayload } from "@/types/product"

const PRODUCTS_ENDPOINT = "/v1/master/products"
/** Uploads can take longer than regular JSON requests on slow connections. */
const UPLOAD_TIMEOUT_MS = 60_000

/**
 * Product API (ProductController, ProductImageController). Needs products.view / create /
 * update / delete; the image endpoints need products.update. Callers show their own errors.
 */
const requestOptions = { skipErrorToast: true } as const

export const productService = {
  async list(params: ProductListParams, signal?: AbortSignal): Promise<PaginatedResult<Product>> {
    const search = params.search.trim()

    const response = await api.get<ApiPaginatedResponse<Product>>(PRODUCTS_ENDPOINT, {
      ...requestOptions,
      signal,
      params: {
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        ...(search !== "" && { search }),
        ...(params.inventory_type && { inventory_type: params.inventory_type }),
        ...(params.low_stock && { low_stock: 1 }),
        ...(params.category_id && { category_id: params.category_id }),
        ...(params.unit_id && { unit_id: params.unit_id }),
        ...(params.is_active !== null && { is_active: params.is_active ? 1 : 0 }),
        ...(params.min_price !== null && { min_price: params.min_price }),
        ...(params.max_price !== null && { max_price: params.max_price }),
      },
    })

    return { items: response.data.data, meta: response.data.meta }
  },

  async get(id: number, signal?: AbortSignal): Promise<Product> {
    const response = await api.get<ApiSuccessResponse<Product>>(`${PRODUCTS_ENDPOINT}/${id}`, { ...requestOptions, signal })

    return response.data.data
  },

  /** Multipart create; the optional image is stored in the same request. */
  async create(payload: ProductPayload, image: File | null): Promise<Product> {
    const formData = new FormData()

    for (const [key, value] of Object.entries(payload)) {
      if (typeof value === "boolean") {
        formData.append(key, value ? "1" : "0")
      } else {
        // An empty value clears a nullable field (ConvertEmptyStringsToNull turns it into null).
        formData.append(key, value === null ? "" : String(value))
      }
    }

    if (image) {
      formData.append("image", image)
    }

    const response = await api.post<ApiSuccessResponse<Product>>(PRODUCTS_ENDPOINT, formData, {
      ...requestOptions,
      timeout: UPLOAD_TIMEOUT_MS,
    })

    return response.data.data
  },

  /** JSON update of the fields; the image has its own endpoints. */
  async update(id: number, payload: Partial<ProductPayload>): Promise<Product> {
    const response = await api.put<ApiSuccessResponse<Product>>(`${PRODUCTS_ENDPOINT}/${id}`, payload, requestOptions)

    return response.data.data
  },

  async uploadImage(id: number, image: File): Promise<Product> {
    const formData = new FormData()
    formData.append("image", image)

    const response = await api.post<ApiSuccessResponse<Product>>(`${PRODUCTS_ENDPOINT}/${id}/image`, formData, {
      ...requestOptions,
      timeout: UPLOAD_TIMEOUT_MS,
    })

    return response.data.data
  },

  async removeImage(id: number): Promise<Product> {
    const response = await api.delete<ApiSuccessResponse<Product>>(`${PRODUCTS_ENDPOINT}/${id}/image`, requestOptions)

    return response.data.data
  },

  /** 409 while the product is referenced (e.g. by transactions). */
  async remove(id: number): Promise<void> {
    await api.delete(`${PRODUCTS_ENDPOINT}/${id}`, requestOptions)
  },
}

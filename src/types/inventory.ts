/** A product offered for inventory transactions (InventoryProductResource): active only, with stock. */
export interface InventoryProduct {
  id: number
  image_url: string | null
  code: string
  name: string
  category?: { id: number; name: string; code: string }
  unit?: { id: number; name: string; abbreviation: string }
  price: number
  /** Current on-hand quantity. */
  stock: number
  is_active: boolean
}

/** GET /v1/inventory/products query. */
export interface InventoryProductListParams {
  search: string
  category_id: number | null
  page: number
  per_page: number
}

/** The user who recorded a stock-in. */
export interface StockInCreator {
  id: number
  name: string
  username: string | null
}

/** One stock-in line (StockInDetailResource). `product.stock` is the current stock, not historical. */
export interface StockInItem {
  id: number
  product?: InventoryProduct
  qty: number
}

/**
 * A stock-in (StockInResource). The list includes items_count / total_qty; the detail adds
 * the lines in `items`. Dates are ISO 8601 (UTC).
 */
export interface StockIn {
  id: number
  transaction_number: string
  transaction_date: string | null
  notes: string | null
  created_by?: StockInCreator
  items_count?: number
  total_qty?: number
  items?: StockInItem[]
  created_at: string | null
  updated_at: string | null
}

/** GET /v1/inventory/stock-ins query (IndexStockInRequest). Empty values are omitted. */
export interface StockInListParams {
  /** Transaction number or notes. */
  search: string
  /** Y-m-d, whole days in the backend's business time zone. */
  start_date: string | null
  end_date: string | null
  created_by: number | null
  sort_by: "transaction_date" | "transaction_number" | "created_at"
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** POST /v1/inventory/stock-ins body. The creator, number and timestamps are set by the server. */
export interface CreateStockInPayload {
  /** ISO 8601 with offset; omitted to use "now". */
  transaction_date?: string
  notes: string | null
  items: Array<{ product_id: number; qty: string }>
}

/** App\Enums\StockOutPurpose: why goods leave the stock. */
export type StockOutPurpose = "internal_use" | "damaged" | "lost" | "sample_promotion" | "transfer" | "other"

/** One stock-out line, with the product's stock right before and after this stock-out. */
export interface StockOutItem {
  id: number
  product?: InventoryProduct
  qty: number
  stock_before: number
  stock_after: number
}

/** A stock-out (StockOutResource). Same shape as a stock-in plus the purpose. */
export interface StockOut extends Omit<StockIn, "items"> {
  purpose: StockOutPurpose
  /** Indonesian label from the backend, e.g. "Barang rusak". */
  purpose_label: string
  items?: StockOutItem[]
}

/** GET /v1/inventory/stock-outs query (IndexStockOutRequest). */
export interface StockOutListParams extends Omit<StockInListParams, "sort_by"> {
  purpose: StockOutPurpose | null
  sort_by: "transaction_date" | "transaction_number" | "purpose" | "created_at"
}

/** POST /v1/inventory/stock-outs body. */
export interface CreateStockOutPayload extends CreateStockInPayload {
  purpose: StockOutPurpose
}

/** App\Enums\StockAdjustmentType */
export type StockAdjustmentType = "INCREASE" | "DECREASE"

/**
 * One adjusted product (StockAdjustmentDetailResource): the stock the system had, the counted
 * (actual) stock, the absolute difference, and the stock right before and after saving.
 */
export interface StockAdjustmentItem {
  id: number
  product?: InventoryProduct
  system_stock: number
  actual_stock: number
  adjustment_qty: number
  stock_before: number
  stock_after: number
  notes: string | null
}

/** A stock adjustment (StockAdjustmentResource). */
export interface StockAdjustment {
  id: number
  transaction_number: string
  transaction_date: string | null
  adjustment_type: StockAdjustmentType
  /** Indonesian label from the backend, e.g. "Penambahan stok". */
  adjustment_type_label: string
  reason: string
  notes: string | null
  created_by?: StockInCreator
  items_count?: number
  total_adjustment_qty?: number
  items?: StockAdjustmentItem[]
  created_at: string | null
  updated_at: string | null
}

/** GET /v1/inventory/stock-adjustments query (IndexStockAdjustmentRequest). */
export interface StockAdjustmentListParams extends Omit<StockInListParams, "sort_by"> {
  adjustment_type: StockAdjustmentType | null
  sort_by: "transaction_date" | "transaction_number" | "adjustment_type" | "created_at"
}

/** POST /v1/inventory/stock-adjustments body: the counted stock per product, not a quantity. */
export interface CreateStockAdjustmentPayload {
  transaction_date?: string
  adjustment_type: StockAdjustmentType
  reason: string
  notes: string | null
  items: Array<{ product_id: number; actual_stock: string; notes: string | null }>
}

/** App\Enums\StockMovementType */
export type StockMovementType = "STOCK_IN" | "STOCK_OUT" | "ADJUSTMENT_IN" | "ADJUSTMENT_OUT"

/** Morph aliases of stock_movements.reference_type (AppServiceProvider::morphMap). */
export type StockMovementReferenceType = "stock_in" | "stock_out" | "stock_adjustment"

/** One ledger entry (StockMovementResource). */
export interface StockMovement {
  id: number
  date: string | null
  transaction_number: string
  reference_type: StockMovementReferenceType | string
  reference_id: number
  movement_type: StockMovementType
  movement_type_label: string
  description: string
  product?: InventoryProduct
  qty_in: number
  qty_out: number
  stock_before: number
  stock_after: number
  /** Running balance within the listed period, when the endpoint computes it. */
  balance_before?: number
  balance_after?: number
  created_by?: StockInCreator
  created_at: string | null
}

/** Totals of a stock card period (StockCardService::build summary). */
export interface StockCardSummary {
  opening_stock: number
  total_in: number
  total_out: number
  closing_stock: number
  current_stock: number
}

/** GET /v1/inventory/stock-card/{product} query (ShowStockCardRequest). */
export interface StockCardParams {
  start_date: string | null
  end_date: string | null
  movement_type: StockMovementType | null
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

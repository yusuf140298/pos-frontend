/** A product offered for inventory transactions (InventoryProductResource): active only, with stock. */
export interface InventoryProduct {
  id: number
  image_url: string | null
  code: string
  /** Stock documents only accept RAW_MATERIAL items. */
  inventory_type?: "RAW_MATERIAL" | "INVENTORY_ASSET"
  name: string
  category?: { id: number; name: string; code: string }
  unit?: { id: number; name: string; abbreviation: string }
  price: number
  /** Current on-hand quantity. */
  stock: number
  minimum_stock?: number | null
  /** Moving weighted average per base unit; null until the first costed stock-in. */
  average_cost?: number | null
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
  /** In the base unit. */
  qty: number
  /** Per base unit; null when no cost was recorded. */
  unit_cost?: number | null
  total_cost?: number | null
  /** As entered, when received in another unit (e.g. dus); null otherwise. */
  purchase_unit?: { id: number; name: string; abbreviation: string } | null
  purchase_quantity?: number | null
  purchase_unit_cost?: number | null
}

/** App\Enums\PurchasePaymentMethod: how a costed stock-in was paid (decides the journal's credit account). */
export type PurchasePaymentMethod = "CASH" | "BANK" | "CREDIT"

/**
 * A stock-in (StockInResource). The list includes items_count / total_qty; the detail adds
 * the lines in `items`. Dates are ISO 8601 (UTC).
 */
export interface StockIn {
  id: number
  transaction_number: string
  transaction_date: string | null
  supplier_name?: string | null
  payment_method?: PurchasePaymentMethod | null
  /** Sum of the line totals; null for a stock-in without costs. */
  total_cost?: number | null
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
  /** Purchase data: with a unit cost on every line and a payment method, the purchase journal is posted. */
  supplier_name?: string | null
  payment_method?: PurchasePaymentMethod | null
  items: Array<{ product_id: number; qty: string; unit_id?: number | null; unit_cost?: string | null }>
}

/** App\Enums\StockOutPurpose: why goods leave the stock. */
export type StockOutPurpose = "internal_use" | "damaged" | "lost" | "expired" | "sample_promotion" | "transfer" | "other"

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
  /** Cost it moved at (purchase cost for costed goods in, average cost otherwise); null before the item had a cost. */
  unit_cost?: number | null
  total_cost?: number | null
  /** Stock card only: running value in card order. */
  balance_value_after?: number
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
  opening_value?: number
  value_in?: number
  value_out?: number
  closing_value?: number
  /** Moving average per base unit; null while the item has no cost. */
  average_cost?: number | null
  /** Current stock x average cost; null while the item has no average cost. */
  current_value?: number | null
  /** Movements recorded before the item had a cost (valued at 0, never guessed). */
  uncosted_movements?: number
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

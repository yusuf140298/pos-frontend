import type { PaginatedResult } from "@/types/api"
import type { InventoryProduct, StockAdjustmentType, StockInCreator, StockMovement, StockMovementType, StockOutPurpose } from "@/types/inventory"

/** App\Enums\StockStatus. LOW_STOCK means 0 < stock < the low-stock threshold. */
export type StockStatus = "OUT_OF_STOCK" | "LOW_STOCK" | "IN_STOCK"

/**
 * GET /v1/inventory/reports/summary (InventoryReportService::summary). Out-of-stock and
 * low-stock counts cover active products only; low_stock_products is null without a threshold.
 */
export interface InventorySummary {
  total_products: number
  active_products: number
  inactive_products: number
  total_stock_qty: number
  active_stock_qty: number
  out_of_stock_products: number
  low_stock_products: number | null
  low_stock_threshold: number | null
  /** Current stock × current purchase price, all products. */
  inventory_value: number
  active_inventory_value: number
  valuation_method: string
}

/** One product of the stock report (StockReportResource). */
export interface StockReportItem {
  id: number
  code: string
  name: string
  category?: { id: number; name: string }
  unit?: { id: number; name: string; abbreviation: string }
  stock: number
  price: number
  /** Stock x master price. */
  inventory_value: number
  /** Per-item low stock level (base unit). */
  minimum_stock?: number | null
  average_cost?: number | null
  last_purchase_cost?: number | null
  /** Stock x moving average cost (the accounting value). */
  valuation_value?: number
  stock_status: StockStatus
  is_active: boolean
}

/** ValuationReportResource: COSTED, MISSING_COST (stock without an average cost yet) or NO_STOCK. */
export type ValuationCostStatus = "COSTED" | "MISSING_COST" | "NO_STOCK"

export interface ValuationItem {
  id: number
  code: string
  name: string
  category?: { id: number; name: string }
  unit?: { id: number; name: string; abbreviation: string }
  stock: number
  average_cost: number | null
  last_purchase_cost: number | null
  valuation_value: number
  cost_status: ValuationCostStatus
  is_active: boolean
}

/** meta.summary of GET /inventory/reports/valuation: all raw materials, the list filters do not apply. */
export interface ValuationSummary {
  valuation_method: string
  as_of: string
  item_count: number
  stock_qty: number
  valuation_value: number
  uncosted_items: number
  negative_stock_items: number
  general_ledger: { account: string; balance: number; difference: number; is_reconciled: boolean }
}

export type ValuationSortBy = "code" | "name" | "stock" | "average_cost" | "valuation_value"

export interface ValuationFilters {
  search: string
  category_id: number | null
  is_active: boolean | null
  cost_status: ValuationCostStatus | null
  sort_by: ValuationSortBy
  sort_direction: "asc" | "desc"
}

export interface ValuationPage extends PaginatedResult<ValuationItem> {
  summary: ValuationSummary
}

/** One stock-in line (StockInReportResource). */
export interface StockInReportItem {
  id: number
  stock_in_id: number
  transaction_number: string
  transaction_date: string | null
  product: InventoryProduct
  qty: number
  created_by: StockInCreator | null
}

/** One stock-out line (StockOutReportResource). */
export interface StockOutReportItem {
  id: number
  stock_out_id: number
  transaction_number: string
  transaction_date: string | null
  purpose: StockOutPurpose
  purpose_label: string
  product: InventoryProduct
  qty: number
  stock_before: number
  stock_after: number
  created_by: StockInCreator | null
}

/** One adjusted product (AdjustmentReportResource). */
export interface AdjustmentReportItem {
  id: number
  stock_adjustment_id: number
  transaction_number: string
  transaction_date: string | null
  adjustment_type: StockAdjustmentType
  reason: string
  product: InventoryProduct
  system_stock: number
  actual_stock: number
  adjustment_qty: number
  notes: string | null
  created_by: StockInCreator | null
}

/** A report page plus the totals of every matching row (meta.totals), not just this page. */
export interface ReportPage<TItem, TTotals> extends PaginatedResult<TItem> {
  totals: TTotals
}

export interface StockReportPage extends ReportPage<StockReportItem, { stock: number; inventory_value: number; valuation_value?: number }> {
  /** Threshold the server applied: the request's, else INVENTORY_LOW_STOCK_THRESHOLD, else null. */
  lowStockThreshold: number | null
}

export type StockInReportPage = ReportPage<StockInReportItem, { qty: number }>
export type StockOutReportPage = ReportPage<StockOutReportItem, { qty: number }>
export type AdjustmentReportPage = ReportPage<AdjustmentReportItem, { adjustment_qty: number }>
export type MovementReportPage = ReportPage<StockMovement, { qty_in: number; qty_out: number }>

export type StockReportSortBy = "code" | "name" | "stock" | "price" | "inventory_value" | "created_at"

/** GET /v1/inventory/reports/stock query (StockReportRequest). Null values are omitted. */
export interface StockReportFilters {
  search: string
  category_id: number | null
  unit_id: number | null
  is_active: boolean | null
  stock_status: StockStatus | null
  /** Decimal strings, as typed. */
  min_stock: string | null
  max_stock: string | null
  low_stock_threshold: string | null
  sort_by: StockReportSortBy
  sort_direction: "asc" | "desc"
}

/** Filters shared by the transaction reports (TransactionReportRequest). Dates are Y-m-d. */
export interface TransactionReportFilters {
  start_date: string | null
  end_date: string | null
  product_id: number | null
  category_id: number | null
  created_by: number | null
}

export interface StockOutReportFilters extends TransactionReportFilters {
  purpose: StockOutPurpose | null
}

export interface AdjustmentReportFilters extends TransactionReportFilters {
  adjustment_type: StockAdjustmentType | null
}

export interface MovementReportFilters extends TransactionReportFilters {
  movement_type: StockMovementType | null
}

export interface ReportPagination {
  page: number
  per_page: number
}

/** Report endpoints under /v1/inventory/reports that have a CSV export. */
export type ExportableReport = "stock" | "stock-in" | "stock-out" | "adjustment" | "movements"

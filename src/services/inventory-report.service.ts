import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginationMeta } from "@/types/api"
import type { StockMovement } from "@/types/inventory"
import type {
  AdjustmentReportFilters,
  AdjustmentReportItem,
  AdjustmentReportPage,
  ExportableReport,
  InventorySummary,
  MovementReportFilters,
  MovementReportPage,
  ReportPagination,
  StockInReportItem,
  StockInReportPage,
  StockOutReportFilters,
  StockOutReportItem,
  StockOutReportPage,
  StockReportFilters,
  StockReportItem,
  StockReportPage,
  TransactionReportFilters,
  ValuationFilters,
  ValuationItem,
  ValuationPage,
  ValuationSummary,
} from "@/types/inventory-report"

const REPORTS_ENDPOINT = "/v1/inventory/reports"
/** Exports stream every matching row, so they may take longer than a normal request. */
const EXPORT_TIMEOUT_MS = 120_000

/** Callers show their own error messages. */
const requestOptions = { skipErrorToast: true } as const

type QueryValue = string | number | null | undefined
type ReportQuery = Record<string, QueryValue>

interface ReportMeta<TTotals> extends PaginationMeta {
  totals: TTotals
  low_stock_threshold?: number | string | null
}

export interface ReportFile {
  blob: Blob
  filename: string
}

/** Drops empty values so the backend applies its own defaults. */
function compact(query: ReportQuery): Record<string, string | number> {
  return Object.fromEntries(Object.entries(query).filter((entry): entry is [string, string | number] => entry[1] !== null && entry[1] !== undefined && entry[1] !== ""))
}

function stockQuery(filters: StockReportFilters): ReportQuery {
  return {
    search: filters.search.trim(),
    category_id: filters.category_id,
    unit_id: filters.unit_id,
    is_active: filters.is_active === null ? null : filters.is_active ? 1 : 0,
    stock_status: filters.stock_status,
    min_stock: filters.min_stock,
    max_stock: filters.max_stock,
    low_stock_threshold: filters.low_stock_threshold,
    sort_by: filters.sort_by,
    sort_direction: filters.sort_direction,
  }
}

function transactionQuery(filters: TransactionReportFilters & Partial<Record<"purpose" | "adjustment_type" | "movement_type", string | null>>): ReportQuery {
  return {
    start_date: filters.start_date,
    end_date: filters.end_date,
    product_id: filters.product_id,
    category_id: filters.category_id,
    created_by: filters.created_by,
    purpose: filters.purpose,
    adjustment_type: filters.adjustment_type,
    movement_type: filters.movement_type,
  }
}

async function listReport<TItem, TTotals>(report: ExportableReport, query: ReportQuery, pagination: ReportPagination, signal?: AbortSignal) {
  const response = await api.get<ApiPaginatedResponse<TItem> & { meta: ReportMeta<TTotals> }>(`${REPORTS_ENDPOINT}/${report}`, {
    ...requestOptions,
    signal,
    params: compact({ ...query, page: pagination.page, per_page: pagination.per_page }),
  })
  const { totals, ...meta } = response.data.meta

  return { items: response.data.data, meta, totals, rawMeta: response.data.meta }
}

/** `attachment; filename="laporan-stok_20261120-101500.csv"` → the file name. */
function filenameFromDisposition(disposition: unknown): string | null {
  if (typeof disposition !== "string") {
    return null
  }

  const encoded = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)

  if (encoded) {
    try {
      return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ""))
    } catch {
      // Fall through to the plain filename.
    }
  }

  const plain = /filename="?([^";]+)"?/i.exec(disposition)

  return plain ? plain[1].trim() : null
}

function fallbackFilename(report: ExportableReport): string {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")
  const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`

  // Same names as InventoryReportController::filename().
  return `laporan-${report === "movements" ? "stock-movements" : report}_${stamp}.csv`
}

/**
 * Inventory reports (InventoryReportController). Viewing needs inventory_reports.view and the
 * CSV exports inventory_reports.export. Every list returns the totals of all matching rows.
 */
export const inventoryReportService = {
  async summary(lowStockThreshold: string | null, signal?: AbortSignal): Promise<InventorySummary> {
    const response = await api.get<ApiSuccessResponse<InventorySummary>>(`${REPORTS_ENDPOINT}/summary`, {
      ...requestOptions,
      signal,
      params: compact({ low_stock_threshold: lowStockThreshold }),
    })
    const summary = response.data.data

    return { ...summary, low_stock_threshold: summary.low_stock_threshold === null ? null : Number(summary.low_stock_threshold) }
  },

  async stock(params: StockReportFilters & ReportPagination, signal?: AbortSignal): Promise<StockReportPage> {
    const { items, meta, totals, rawMeta } = await listReport<StockReportItem, StockReportPage["totals"]>("stock", stockQuery(params), params, signal)
    const threshold = rawMeta.low_stock_threshold

    return { items, meta, totals, lowStockThreshold: threshold === null || threshold === undefined ? null : Number(threshold) }
  },

  /** Raw materials at moving weighted average, reconciled with the inventory account (POSTED journals). */
  async valuation(params: ValuationFilters & ReportPagination, signal?: AbortSignal): Promise<ValuationPage> {
    const search = params.search.trim()
    const response = await api.get<ApiPaginatedResponse<ValuationItem> & { meta: PaginationMeta & { summary: ValuationSummary } }>(`${REPORTS_ENDPOINT}/valuation`, {
      ...requestOptions,
      signal,
      params: compact({
        page: params.page,
        per_page: params.per_page,
        sort_by: params.sort_by,
        sort_direction: params.sort_direction,
        search: search === "" ? null : search,
        category_id: params.category_id,
        is_active: params.is_active === null ? null : params.is_active ? 1 : 0,
        cost_status: params.cost_status,
      }),
    })

    return { items: response.data.data, meta: response.data.meta, summary: response.data.meta.summary }
  },

  async stockIn(params: TransactionReportFilters & ReportPagination, signal?: AbortSignal): Promise<StockInReportPage> {
    const { items, meta, totals } = await listReport<StockInReportItem, StockInReportPage["totals"]>("stock-in", transactionQuery(params), params, signal)

    return { items, meta, totals }
  },

  async stockOut(params: StockOutReportFilters & ReportPagination, signal?: AbortSignal): Promise<StockOutReportPage> {
    const { items, meta, totals } = await listReport<StockOutReportItem, StockOutReportPage["totals"]>("stock-out", transactionQuery(params), params, signal)

    return { items, meta, totals }
  },

  async adjustment(params: AdjustmentReportFilters & ReportPagination, signal?: AbortSignal): Promise<AdjustmentReportPage> {
    const { items, meta, totals } = await listReport<AdjustmentReportItem, AdjustmentReportPage["totals"]>("adjustment", transactionQuery(params), params, signal)

    return { items, meta, totals }
  },

  async movements(params: MovementReportFilters & ReportPagination, signal?: AbortSignal): Promise<MovementReportPage> {
    const { items, meta, totals } = await listReport<StockMovement, MovementReportPage["totals"]>("movements", transactionQuery(params), params, signal)

    return { items, meta, totals }
  },

  /**
   * Downloads the CSV of every row matching the filters (no pagination). The file name comes
   * from Content-Disposition when the browser may read it, otherwise it is built locally.
   */
  async export(report: ExportableReport, filters: StockReportFilters | TransactionReportFilters): Promise<ReportFile> {
    const query = report === "stock" ? stockQuery(filters as StockReportFilters) : transactionQuery(filters as TransactionReportFilters)
    const response = await api.get<Blob>(`${REPORTS_ENDPOINT}/${report}/export`, {
      ...requestOptions,
      params: compact(query),
      responseType: "blob",
      timeout: EXPORT_TIMEOUT_MS,
    })

    return { blob: response.data, filename: filenameFromDisposition(response.headers["content-disposition"]) ?? fallbackFilename(report) }
  },
}

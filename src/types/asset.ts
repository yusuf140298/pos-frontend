/** App\Enums\AssetCondition. DISPOSED is set only by the dispose endpoint. */
export type AssetCondition = "NEW" | "GOOD" | "NEEDS_REPAIR" | "DAMAGED" | "DISPOSED"

/** App\Enums\AssetStatus */
export type AssetStatus = "ACTIVE" | "DISPOSED"

/** App\Enums\AssetLogEvent */
export type AssetLogEvent = "REGISTERED" | "MOVED" | "CONDITION_CHANGED" | "UPDATED" | "MAINTENANCE" | "DISPOSED"

export interface AssetLog {
  id: number
  event: AssetLogEvent
  from_location: string | null
  to_location: string | null
  from_condition: AssetCondition | null
  to_condition: AssetCondition | null
  /** Maintenance cost (informative; the payment is an expense). */
  cost: number | null
  notes: string | null
  occurred_on: string
  user: { id: number; name: string } | null
  created_at: string | null
}

/**
 * One registered unit or lot of an INVENTORY_ASSET item (InventoryAssetResource). The register
 * is operational only: no stock movements, no journals, no depreciation yet. `logs` only on the detail.
 */
export interface InventoryAsset {
  id: number
  inventory_code: string
  product: {
    id: number
    code: string
    name: string
    category?: { id: number; name: string }
    unit?: { id: number; name: string; abbreviation: string }
  }
  quantity: number
  acquisition_date: string | null
  /** Total of this registration. */
  acquisition_cost: number | null
  serial_number: string | null
  brand: string | null
  model: string | null
  location: string | null
  condition: AssetCondition
  condition_label: string
  status: AssetStatus
  is_fixed_asset: boolean
  useful_life_months: number | null
  salvage_value: number | null
  expense: { id: number; expense_number: string | null; amount: number; status: string } | null
  disposed_at: string | null
  disposal_reason: string | null
  notes: string | null
  created_by?: { id: number; name: string } | null
  logs?: AssetLog[]
  created_at: string | null
  updated_at: string | null
}

export type AssetSortBy = "inventory_code" | "acquisition_date" | "acquisition_cost" | "location" | "condition" | "status" | "created_at"

/** GET /v1/inventory/assets and /register query (IndexInventoryAssetRequest). Empty values are omitted. */
export interface AssetListParams {
  search: string
  product_id: number | null
  category_id: number | null
  location: string | null
  condition: AssetCondition | null
  status: AssetStatus | null
  is_fixed_asset: boolean | null
  acquired_from: string | null
  acquired_to: string | null
  sort_by: AssetSortBy
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** Create (product_id required) or update body. Decimals are strings with ".". */
export interface AssetPayload {
  product_id?: number
  inventory_code: string | null
  quantity: string
  acquisition_date: string | null
  acquisition_cost: string | null
  serial_number: string | null
  brand: string | null
  model: string | null
  location: string | null
  condition: Exclude<AssetCondition, "DISPOSED">
  is_fixed_asset: boolean
  useful_life_months: number | null
  salvage_value: string | null
  expense_id: number | null
  notes: string | null
  /** Update only: reason written in the history. */
  log_notes?: string | null
}

export interface AssetMaintenancePayload {
  occurred_on: string
  notes: string
  cost: string | null
  condition: Exclude<AssetCondition, "DISPOSED"> | null
}

export interface AssetDisposePayload {
  disposed_at: string
  reason: string
  notes: string | null
}

export interface AssetGroupTotal {
  key: string
  asset_count: number
  quantity: number
  acquisition_cost: number
}

/** GET /v1/inventory/assets/register: totals of the filtered assets, at acquisition cost (no depreciation). */
export interface AssetRegisterSummary {
  asset_count: number
  quantity: number
  acquisition_cost: number
  assets_without_cost: number
  by_condition: AssetGroupTotal[]
  by_location: AssetGroupTotal[]
  by_item: Array<{ product_id: number; code: string; name: string; asset_count: number; quantity: number; acquisition_cost: number }>
  valuation_note: string
}

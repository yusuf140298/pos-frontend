/** Table area as returned by /v1/master/table-areas (App\Http\Resources\V1\Master\TableAreaResource). */
export interface TableArea {
  id: number
  name: string
  /** Uppercase, letters / numbers / "-" / "_". */
  code: string
  description: string | null
  is_active: boolean
  /** All tables of the area, active and inactive. */
  tables_count?: number
  created_at: string | null
  updated_at: string | null
}

/** POST / PUT /v1/master/table-areas body. */
export interface TableAreaPayload {
  name: string
  code: string
  description: string | null
  is_active: boolean
}

/**
 * Dining table as returned by /v1/master/tables (App\Http\Resources\V1\Master\TableResource).
 * Named DiningTable to avoid confusion with the <Table> UI component. Occupancy is not part of
 * this master record.
 */
export interface DiningTable {
  id: number
  table_area_id: number
  /** Uppercase, unique within its area, e.g. "T01". */
  table_number: string
  name: string | null
  capacity: number
  description: string | null
  is_active: boolean
  area?: Pick<TableArea, "id" | "name" | "code" | "is_active">
  created_at: string | null
  updated_at: string | null
}

export type DiningTableSortBy = "table_number" | "name" | "capacity" | "is_active" | "created_at" | "updated_at"

/** GET /v1/master/tables query (IndexTableRequest). Null values are omitted. */
export interface DiningTableListParams {
  /** Table number or name. */
  search: string
  table_area_id: number | null
  is_active: boolean | null
  min_capacity: number | null
  max_capacity: number | null
  sort_by: DiningTableSortBy
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** POST / PUT /v1/master/tables body. */
export interface DiningTablePayload {
  table_area_id: number
  table_number: string
  name: string | null
  capacity: number
  description: string | null
  is_active: boolean
}

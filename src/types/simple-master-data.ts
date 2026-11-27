/** App\Enums\ActiveStatus: status of simple master data such as positions and job titles. */
export type ActiveStatus = "active" | "inactive"

/**
 * A simple master data record (positions, job titles) as returned by
 * PositionResource / JobTitleResource. `employees_count` is included by the list,
 * create and update endpoints.
 */
export interface SimpleMasterDataRecord {
  id: number
  name: string
  description: string | null
  status: ActiveStatus
  employees_count?: number
  created_at: string | null
  updated_at: string | null
}

/** List query (IndexPositionRequest / IndexJobTitleRequest). Empty values are omitted. */
export interface SimpleMasterDataListParams {
  search: string
  status: ActiveStatus | null
  page: number
  per_page: number
}

/** Create / update body (Store*Request / Update*Request). */
export interface SimpleMasterDataPayload {
  name: string
  description: string | null
  status: ActiveStatus
}

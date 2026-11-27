import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

/** App\Enums\EmployeeStatus. Only active employees may sign in. */
export type EmployeeStatus = "active" | "inactive" | "resigned"

/** Login account linked to the employee (only in the detail response). */
export interface EmployeeAccount {
  id: number
  username: string | null
  email: string
  roles: string[]
  can_login: boolean
}

/**
 * An employee as returned by /v1/master/employees (App\Http\Resources\V1\Master\EmployeeResource).
 * The list includes position, job title and `has_user_account`; the detail adds `account`.
 */
export interface Employee {
  id: number
  nip: string
  full_name: string
  phone: string
  email: string
  photo_url: string | null
  address: string | null
  /** Y-m-d */
  join_date: string | null
  status: EmployeeStatus
  position?: SimpleMasterDataRecord | null
  job_title?: SimpleMasterDataRecord | null
  has_user_account?: boolean
  account?: EmployeeAccount | null
  created_at: string | null
  updated_at: string | null
}

/** GET /v1/master/employees query (IndexEmployeeRequest). Empty values are omitted. */
export interface EmployeeListParams {
  search: string
  status: EmployeeStatus | null
  position_id: number | null
  job_title_id: number | null
  /** Order by creation date; the backend default is newest first. */
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** Fields sent as multipart/form-data to create or update an employee. */
export interface EmployeePayload {
  nip: string
  full_name: string
  phone: string
  email: string
  position_id: number
  job_title_id: number
  address: string | null
  /** Y-m-d */
  join_date: string
  status: EmployeeStatus
}

/** Photo change sent with the payload: a new file, a removal (update only), or nothing. */
export type EmployeePhotoChange = { kind: "unchanged" } | { kind: "replace"; file: File } | { kind: "remove" }

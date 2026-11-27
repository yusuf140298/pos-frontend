import type { AuthUser } from "@/features/auth/types/auth.types"
import type { EmployeeStatus } from "@/types/employee"

/**
 * A user account as returned by /v1/master/users (App\Http\Resources\V1\UserResource),
 * with employee (position, job title) and roles loaded. Same shape as the signed-in user.
 */
export type ManagedUser = AuthUser

/** GET /v1/master/users query (IndexUserRequest). Empty values are omitted. */
export interface UserListParams {
  /** Username, email, employee name or NIP. */
  search: string
  /** Role name. */
  role: string | null
  /** Status of the linked employee. */
  status: EmployeeStatus | null
  page: number
  per_page: number
}

/** POST /v1/master/users body (StoreUserRequest). */
export interface CreateUserPayload {
  employee_id: number
  username: string
  email: string
  password: string
  password_confirmation: string
  /** Sent only when the actor may assign roles (user.assign_role). */
  roles?: string[]
}

/** PUT /v1/master/users/{id} body (UpdateUserRequest). Omitted fields stay unchanged. */
export interface UpdateUserPayload {
  username: string
  email: string
  password?: string
  password_confirmation?: string
  roles?: string[]
}

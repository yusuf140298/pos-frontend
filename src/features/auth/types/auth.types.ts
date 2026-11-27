/**
 * Shapes returned by the Laravel auth endpoints (App\Http\Resources\V1\UserResource).
 * Optional fields are only present when the backend eager loads the related data,
 * so every consumer must handle them being undefined or null.
 */

export interface ReferenceItem {
  id: number
  name: string
  [key: string]: unknown
}

export interface AuthEmployee {
  id: number
  nip: string | null
  full_name: string
  phone: string | null
  email: string | null
  photo_url: string | null
  address: string | null
  join_date: string | null
  status: string
  position?: ReferenceItem | null
  job_title?: ReferenceItem | null
}

export interface AuthUser {
  id: number
  username: string | null
  name: string
  email: string
  email_verified_at: string | null
  employee?: AuthEmployee | null
  /** Spatie role names. Undefined when the backend did not include roles. */
  roles?: string[]
  /** Effective Spatie permission names. Undefined when the backend did not include permissions. */
  permissions?: string[]
  created_at: string | null
  updated_at: string | null
}

export interface LoginCredentials {
  email: string
  password: string
  /** Keep the session after the browser is closed (persists the token in localStorage). */
  rememberMe: boolean
}

/** POST /v1/auth/login → data */
export interface LoginResponseData {
  user: AuthUser
  access_token: string
  token_type: string
  expires_at: string | null
}

/** GET /v1/auth/me → data */
export interface CurrentUserResponseData {
  user: AuthUser
}

export type AuthStatus = "checking" | "authenticated" | "unauthenticated" | "error"

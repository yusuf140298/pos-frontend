import { createContext } from "react"

import type { AuthStatus, AuthUser, LoginCredentials } from "@/features/auth/types/auth.types"

export interface LogoutResult {
  /** False when the API call failed (e.g. token already invalid); the local session is cleared anyway. */
  revokedOnServer: boolean
}

export interface AuthContextValue {
  user: AuthUser | null
  status: AuthStatus
  isAuthenticated: boolean
  login: (credentials: LoginCredentials) => Promise<AuthUser>
  logout: () => Promise<LogoutResult>
  /** Re-fetches /auth/me and updates the user (e.g. after roles change). */
  refreshUser: () => Promise<AuthUser>
  /** Retries the startup session check after a network/server error. */
  retrySessionCheck: () => void
  hasPermission: (permission: string) => boolean
  hasRole: (role: string) => boolean
  /** UI visibility check; see `canAccess` in features/auth/lib/permissions. */
  can: (permission?: string) => boolean
}

export const AuthContext = createContext<AuthContextValue | null>(null)

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { toast } from "sonner"

import { AuthContext, type AuthContextValue, type LogoutResult } from "@/features/auth/context/auth-context-value"
import { canAccess, hasPermission, hasRole } from "@/features/auth/lib/permissions"
import { authService } from "@/features/auth/services/auth-service"
import type { AuthStatus, AuthUser, LoginCredentials } from "@/features/auth/types/auth.types"
import { onUnauthorized } from "@/services/api-interceptors"
import { isApiError } from "@/types/api"

interface AuthState {
  status: AuthStatus
  user: AuthUser | null
}

const signedOutState: AuthState = { status: "unauthenticated", user: null }

function initialAuthState(): AuthState {
  return authService.hasStoredSession() ? { status: "checking", user: null } : signedOutState
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(initialAuthState)

  // A 401 from any authenticated request ends the session; route guards then redirect to /login.
  useEffect(() => onUnauthorized(() => setState(signedOutState)), [])

  // Validate the stored token on startup (and on manual retry).
  useEffect(() => {
    if (state.status !== "checking") {
      return
    }

    const controller = new AbortController()

    authService
      .getCurrentUser(controller.signal)
      .then((user) => setState({ status: "authenticated", user }))
      .catch(async (error: unknown) => {
        if (controller.signal.aborted) {
          return
        }

        if (isApiError(error) && error.status === 401) {
          // The interceptor already cleared the token.
          setState(signedOutState)

          return
        }

        if (isApiError(error) && error.status === 403) {
          // The account exists but may not use the application (inactive employee).
          await authService.logout().catch(() => undefined)
          setState(signedOutState)
          toast.error("Sesi tidak dapat dilanjutkan", { description: error.message })

          return
        }

        // Network or server error: keep the token so the user can retry.
        setState({ status: "error", user: null })
      })

    return () => controller.abort()
  }, [state.status])

  const login = useCallback(async (credentials: LoginCredentials): Promise<AuthUser> => {
    const user = await authService.login(credentials)
    setState({ status: "authenticated", user })

    return user
  }, [])

  const logout = useCallback(async (): Promise<LogoutResult> => {
    try {
      await authService.logout()

      return { revokedOnServer: true }
    } catch {
      return { revokedOnServer: false }
    } finally {
      setState(signedOutState)
    }
  }, [])

  const refreshUser = useCallback(async (): Promise<AuthUser> => {
    const user = await authService.getCurrentUser()
    setState({ status: "authenticated", user })

    return user
  }, [])

  const retrySessionCheck = useCallback(() => {
    setState(authService.hasStoredSession() ? { status: "checking", user: null } : signedOutState)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.user,
      status: state.status,
      isAuthenticated: state.status === "authenticated" && state.user !== null,
      login,
      logout,
      refreshUser,
      retrySessionCheck,
      hasPermission: (permission) => hasPermission(state.user, permission),
      hasRole: (role) => hasRole(state.user, role),
      can: (permission) => canAccess(state.user, permission),
    }),
    [state, login, logout, refreshUser, retrySessionCheck],
  )

  return <AuthContext value={value}>{children}</AuthContext>
}

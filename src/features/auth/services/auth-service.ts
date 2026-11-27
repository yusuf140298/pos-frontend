import { api } from "@/services/api"
import { tokenStorage } from "@/features/auth/services/token-storage"
import type {
  AuthUser,
  CurrentUserResponseData,
  LoginCredentials,
  LoginResponseData,
} from "@/features/auth/types/auth.types"
import type { ApiSuccessResponse } from "@/types/api"

export const AUTH_ENDPOINTS = {
  login: "/v1/auth/login",
  me: "/v1/auth/me",
  logout: "/v1/auth/logout",
} as const

/** Token name stored by Sanctum (personal_access_tokens.name) for tokens issued to this app. */
const DEVICE_NAME = "web-admin"

export const authService = {
  /**
   * Exchanges credentials for a Sanctum token and stores it.
   * The password is only sent in the request body and never kept.
   */
  async login({ email, password, rememberMe }: LoginCredentials): Promise<AuthUser> {
    // Never send a stale token along with new credentials.
    tokenStorage.clear()

    const response = await api.post<ApiSuccessResponse<LoginResponseData>>(
      AUTH_ENDPOINTS.login,
      { email, password, device_name: DEVICE_NAME },
      { skipAuthHandling: true, skipErrorToast: true },
    )

    const { access_token: accessToken, expires_at: expiresAt, user } = response.data.data

    tokenStorage.save(accessToken, expiresAt, rememberMe)

    return user
  },

  async getCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
    const response = await api.get<ApiSuccessResponse<CurrentUserResponseData>>(AUTH_ENDPOINTS.me, {
      signal,
      skipErrorToast: true,
    })

    return response.data.data.user
  },

  /**
   * Revokes the current token on the server, then always clears the local session,
   * even when the request fails (expired token, network error).
   */
  async logout(): Promise<void> {
    try {
      if (tokenStorage.getToken()) {
        await api.post(AUTH_ENDPOINTS.logout, null, { skipAuthHandling: true, skipErrorToast: true })
      }
    } finally {
      tokenStorage.clear()
    }
  },

  /** Clears the local session without calling the API. */
  clearSession(): void {
    tokenStorage.clear()
  },

  hasStoredSession(): boolean {
    return tokenStorage.getToken() !== null
  },
}

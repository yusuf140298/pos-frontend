import { AxiosError, type AxiosInstance } from "axios"
import { toast } from "sonner"

import { tokenStorage } from "@/features/auth/services/token-storage"
import type { ApiError, ApiErrorResponse } from "@/types/api"

type UnauthorizedHandler = () => void

let unauthorizedHandler: UnauthorizedHandler | null = null

/**
 * Registers the callback that resets the auth state after a 401.
 * Returns an unsubscribe function for effect cleanup.
 */
export function onUnauthorized(handler: UnauthorizedHandler): () => void {
  unauthorizedHandler = handler

  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null
    }
  }
}

export function installApiInterceptors(instance: AxiosInstance): void {
  instance.interceptors.request.use((config) => {
    const token = tokenStorage.getToken()

    if (token && !config.headers.has("Authorization")) {
      config.headers.set("Authorization", `Bearer ${token}`)
    }

    return config
  })

  instance.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ApiErrorResponse>) => {
      const apiError = toApiError(error)
      const config = error.config

      if (apiError.status === 401 && !config?.skipAuthHandling) {
        handleUnauthorized(String(config?.headers?.get?.("Authorization") ?? ""))
      }

      if (apiError.status === 403 && !config?.skipErrorToast) {
        toast.error("Akses ditolak", {
          id: "api-forbidden",
          description: apiError.message || "Anda tidak memiliki izin untuk melakukan tindakan ini.",
        })
      }

      return Promise.reject(apiError)
    },
  )
}

/**
 * Ends the local session once per token. Concurrent 401 responses for the same
 * token, or late responses for a token that was already replaced, are ignored,
 * which prevents repeated redirects and duplicate toasts.
 */
function handleUnauthorized(authorizationHeader: string): void {
  const currentToken = tokenStorage.getToken()

  if (!currentToken || authorizationHeader !== `Bearer ${currentToken}`) {
    return
  }

  tokenStorage.clear()
  unauthorizedHandler?.()

  toast.error("Sesi Anda telah berakhir", {
    id: "session-ended",
    description: "Silakan masuk kembali untuk melanjutkan.",
  })
}

/**
 * Converts an Axios error into a predictable shape for forms and toasts.
 */
export function toApiError(error: AxiosError<ApiErrorResponse>): ApiError {
  if (error.response) {
    const retryAfter = Number(error.response.headers?.["retry-after"])

    return {
      isApiError: true,
      status: error.response.status,
      message: error.response.data?.message || error.message,
      errors: error.response.data?.errors ?? {},
      retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    }
  }

  return {
    isApiError: true,
    status: null,
    message:
      error.code === AxiosError.ECONNABORTED
        ? "Server terlalu lama merespons. Silakan coba lagi."
        : "Server tidak dapat dihubungi. Periksa koneksi internet Anda.",
    errors: {},
    retryAfterSeconds: null,
  }
}

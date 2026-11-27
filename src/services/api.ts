import axios from "axios"

import { installApiInterceptors } from "@/services/api-interceptors"

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL

if (!apiBaseUrl) {
  console.warn("VITE_API_BASE_URL is not set. Copy .env.example to .env to configure the API URL.")
}

declare module "axios" {
  interface AxiosRequestConfig {
    /**
     * Skip the global 401 handling (session reset + redirect).
     * Used by login (wrong credentials are a 401) and logout (handled locally).
     */
    skipAuthHandling?: boolean
    /** Skip the global 403 toast because the caller shows its own message. */
    skipErrorToast?: boolean
  }
}

/**
 * Shared Axios instance for the Laravel REST API.
 * Endpoint paths include the API version, e.g. `/v1/auth/login`.
 *
 * No default Content-Type: Axios sends `application/json` for plain objects on its own,
 * and for FormData the browser must set `multipart/form-data` with its boundary.
 * (A global JSON Content-Type would make Axios serialize FormData to JSON and drop files.)
 */
export const api = axios.create({
  baseURL: apiBaseUrl,
  timeout: 15_000,
  headers: {
    Accept: "application/json",
    "X-Requested-With": "XMLHttpRequest",
  },
})

installApiInterceptors(api)

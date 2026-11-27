import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"

import { APP_NAME } from "@/config/app"
import {
  StoreBrandingContext,
  type StoreBranding,
  type StoreBrandingContextValue,
} from "@/features/store-branding/context/store-branding-context-value"
import { publicStoreService } from "@/services/public-store.service"

const STORAGE_KEY = "store.branding"

/** Last known branding, so the store name shows immediately instead of the placeholder. */
function readCachedBranding(): StoreBranding {
  try {
    const cached = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<StoreBranding> | null

    if (cached && typeof cached.name === "string" && cached.name !== "") {
      return { name: cached.name, logoUrl: typeof cached.logoUrl === "string" ? cached.logoUrl : null }
    }
  } catch {
    // Storage unavailable or corrupt: fall back to the default name.
  }

  return { name: APP_NAME, logoUrl: null }
}

/**
 * Store name and logo from GET /v1/public/store (no sign-in needed), used by the logo,
 * sidebar, login page and document title. Keeps the last value when the request fails.
 */
export function StoreBrandingProvider({ children }: { children: ReactNode }) {
  const [branding, setBranding] = useState<StoreBranding>(readCachedBranding)
  const [refreshCount, setRefreshCount] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    publicStoreService
      .getPublicStore(controller.signal)
      .then((store) => {
        const next: StoreBranding = { name: store.store_name || APP_NAME, logoUrl: store.store_logo_url }
        setBranding(next)

        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
        } catch {
          // Only a cache.
        }
      })
      .catch(() => undefined)

    return () => controller.abort()
  }, [refreshCount])

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), [])

  const value = useMemo<StoreBrandingContextValue>(() => ({ ...branding, refresh }), [branding, refresh])

  return <StoreBrandingContext.Provider value={value}>{children}</StoreBrandingContext.Provider>
}

import { createContext } from "react"

export interface StoreBranding {
  /** Store name from the settings, or APP_NAME until it is known. */
  name: string
  logoUrl: string | null
}

export interface StoreBrandingContextValue extends StoreBranding {
  /** Fetches the public store data again, e.g. after the store settings were saved. */
  refresh: () => void
}

export const StoreBrandingContext = createContext<StoreBrandingContextValue | null>(null)

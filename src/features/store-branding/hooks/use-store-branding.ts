import { useContext } from "react"

import {
  StoreBrandingContext,
  type StoreBrandingContextValue,
} from "@/features/store-branding/context/store-branding-context-value"

export function useStoreBranding(): StoreBrandingContextValue {
  const context = useContext(StoreBrandingContext)

  if (!context) {
    throw new Error("useStoreBranding must be used within <StoreBrandingProvider>.")
  }

  return context
}

import { useSyncExternalStore } from "react"

/**
 * Subscribes to a CSS media query, e.g. useMediaQuery("(min-width: 768px)").
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mediaQueryList = window.matchMedia(query)
      mediaQueryList.addEventListener("change", onChange)

      return () => mediaQueryList.removeEventListener("change", onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

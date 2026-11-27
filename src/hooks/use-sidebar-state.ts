import { useCallback, useState } from "react"

import { useMediaQuery } from "@/hooks/use-media-query"

const STORAGE_KEY = "ui.sidebar-collapsed"

function readPreference(): boolean | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY)

    return value === null ? null : value === "true"
  } catch {
    return null
  }
}

/**
 * Desktop sidebar collapse state.
 * Without a saved preference the sidebar starts collapsed on tablet widths (< 1024px)
 * and expanded on larger screens. Toggling saves the choice for this browser.
 */
export function useSidebarState() {
  const [preference, setPreference] = useState<boolean | null>(readPreference)
  const isTabletWidth = useMediaQuery("(max-width: 1023px)")

  const isCollapsed = preference ?? isTabletWidth

  const toggle = useCallback(() => {
    const next = !isCollapsed
    setPreference(next)

    try {
      window.localStorage.setItem(STORAGE_KEY, String(next))
    } catch {
      // Preference is only kept for this page load.
    }
  }, [isCollapsed])

  return { isCollapsed, toggle }
}

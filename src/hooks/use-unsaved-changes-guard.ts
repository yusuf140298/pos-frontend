import { useEffect, useRef } from "react"
import { useBlocker } from "react-router-dom"

/**
 * Asks for confirmation before leaving a page with unsaved changes: in-app navigation is
 * blocked (render <UnsavedChangesDialog blocker={…} />), and reloading or closing the tab
 * triggers the browser's own prompt.
 *
 * Call `allowNextNavigation()` right before navigating away on purpose (e.g. after saving).
 */
export function useUnsavedChangesGuard(hasUnsavedChanges: boolean) {
  const isNavigationAllowedRef = useRef(false)

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedChanges && !isNavigationAllowedRef.current && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasUnsavedChanges])

  const allowNextNavigation = () => {
    isNavigationAllowedRef.current = true
  }

  return { blocker, allowNextNavigation }
}

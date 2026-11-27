import { useMatches } from "react-router-dom"

import { isRouteHandle, type RouteHandle } from "@/types/route"

/** Returns the handle of the deepest matched route that defines one. */
export function useRouteHandle(): RouteHandle | undefined {
  const matches = useMatches()

  for (let index = matches.length - 1; index >= 0; index--) {
    const handle = matches[index].handle

    if (isRouteHandle(handle)) {
      return handle
    }
  }

  return undefined
}

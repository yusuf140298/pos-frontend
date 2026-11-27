import { useCallback, useEffect, useState } from "react"

import { asApiError, type ApiError, type PaginatedResult } from "@/types/api"

type SettledState<TResult> =
  | { status: "success"; data: TResult; error: null }
  | { status: "error"; data: undefined; error: ApiError }

interface PaginatedResource<TResult> {
  status: "loading" | "success" | "error"
  data: TResult | undefined
  error: ApiError | null
  /** True while a request is in flight, including refetches that keep the previous page visible. */
  isFetching: boolean
  /** Fetches the current page again, e.g. after a create, update or delete. */
  reload: () => void
}

/**
 * Loads a paginated list for `params` and refetches whenever they change. The previous page
 * stays on screen during a refetch (`isFetching`) so the table does not jump to a skeleton;
 * after an error, the next request shows the loading state again.
 *
 * `load` must be stable (module-level or memoized). `params` may be a new object on every
 * render: requests only restart when its JSON value changes.
 */
export function usePaginatedResource<TResult extends PaginatedResult<unknown>, TParams>(
  load: (params: TParams, signal: AbortSignal) => Promise<TResult>,
  params: TParams,
): PaginatedResource<TResult> {
  const paramsKey = JSON.stringify(params)
  const [reloadCount, setReloadCount] = useState(0)
  const requestKey = `${reloadCount}:${paramsKey}`

  /** Result of the last finished request, tagged with the request it answered. */
  const [settled, setSettled] = useState<(SettledState<TResult> & { requestKey: string }) | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    load(JSON.parse(paramsKey) as TParams, controller.signal)
      .then((data) => setSettled({ status: "success", data, error: null, requestKey }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setSettled({ status: "error", data: undefined, error: asApiError(error), requestKey })
        }
      })

    return () => controller.abort()
  }, [load, paramsKey, requestKey])

  const reload = useCallback(() => setReloadCount((count) => count + 1), [])

  const isFetching = settled?.requestKey !== requestKey

  if (!settled || (settled.status === "error" && isFetching)) {
    return { status: "loading", data: undefined, error: null, isFetching: true, reload }
  }

  return { status: settled.status, data: settled.data, error: settled.error, isFetching, reload }
}

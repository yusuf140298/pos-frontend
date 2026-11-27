import { useCallback, useEffect, useState } from "react"

import { asApiError, type ApiError } from "@/types/api"

type ApiResourceState<TData> =
  | { status: "loading"; data: undefined; error: null }
  | { status: "success"; data: TData; error: null }
  | { status: "error"; data: undefined; error: ApiError }

interface ApiResource<TData> {
  status: ApiResourceState<TData>["status"]
  data: TData | undefined
  error: ApiError | null
  /** Re-fetches and resolves with the fresh data (rejects on failure, keeping the current data). */
  reload: () => Promise<TData>
  /** Replaces the cached data, e.g. with the response of a successful save. */
  setData: (data: TData) => void
}

/**
 * Loads one API resource on mount. `load` must be stable (a module-level function or a
 * memoized callback), otherwise it would refetch on every render.
 */
export function useApiResource<TData>(load: (signal: AbortSignal) => Promise<TData>): ApiResource<TData> {
  const [state, setState] = useState<ApiResourceState<TData>>({ status: "loading", data: undefined, error: null })

  useEffect(() => {
    const controller = new AbortController()

    load(controller.signal)
      .then((data) => setState({ status: "success", data, error: null }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState({ status: "error", data: undefined, error: asApiError(error) })
        }
      })

    return () => controller.abort()
  }, [load])

  const reload = useCallback(async (): Promise<TData> => {
    const data = await load(new AbortController().signal)
    setState({ status: "success", data, error: null })

    return data
  }, [load])

  const retry = useCallback(async (): Promise<TData> => {
    setState({ status: "loading", data: undefined, error: null })

    try {
      return await reload()
    } catch (error) {
      setState({ status: "error", data: undefined, error: asApiError(error) })
      throw error
    }
  }, [reload])

  const setData = useCallback((data: TData) => setState({ status: "success", data, error: null }), [])

  return {
    status: state.status,
    data: state.data,
    error: state.error,
    reload: state.status === "error" ? retry : reload,
    setData,
  }
}

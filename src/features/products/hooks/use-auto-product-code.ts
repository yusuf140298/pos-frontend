import { useCallback, useEffect, useState } from "react"

import { generateProductCode, type GeneratedProductCode } from "@/features/products/lib/generate-product-code"
import { asApiError } from "@/types/api"

interface AutoCodeRequest {
  categoryId: number
  categoryCode: string
  /** Skip numbers up to this one (after the server said the suggested code is taken). */
  startAfter: number
  attempt: number
}

type Settled =
  | { status: "ready"; result: GeneratedProductCode; key: string }
  | { status: "error"; message: string; key: string }

export interface AutoProductCode {
  status: "idle" | "loading" | "ready" | "error"
  code: string | null
  sequence: number | null
  error: string | null
  /** Generates again, e.g. after a save failed because the code was taken meanwhile. */
  regenerate: (skipTakenSequence?: number) => void
}

/**
 * Keeps a suggested product code for the chosen category while `enabled` (create form with
 * automatic code on). Re-runs when the category changes; stale responses are ignored.
 */
export function useAutoProductCode(category: { id: number; code: string } | null, enabled: boolean): AutoProductCode {
  /** Retry state belongs to one category; switching category starts from its own count again. */
  const [retry, setRetry] = useState<{ categoryId: number | null; startAfter: number; attempt: number }>({
    categoryId: null,
    startAfter: 0,
    attempt: 0,
  })
  const [settled, setSettled] = useState<Settled | null>(null)

  const isRetryForCategory = category !== null && retry.categoryId === category.id
  const request: AutoCodeRequest | null =
    enabled && category
      ? {
          categoryId: category.id,
          categoryCode: category.code,
          startAfter: isRetryForCategory ? retry.startAfter : 0,
          attempt: isRetryForCategory ? retry.attempt : 0,
        }
      : null
  const requestKey = request ? JSON.stringify(request) : null

  useEffect(() => {
    if (!requestKey) {
      return
    }

    const { categoryId, categoryCode, startAfter } = JSON.parse(requestKey) as AutoCodeRequest
    const controller = new AbortController()

    generateProductCode(categoryId, categoryCode, controller.signal, startAfter)
      .then((result) => setSettled({ status: "ready", result, key: requestKey }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : asApiError(error).message
          setSettled({ status: "error", message, key: requestKey })
        }
      })

    return () => controller.abort()
  }, [requestKey])

  const categoryId = category?.id ?? null
  const regenerate = useCallback(
    (skipTakenSequence?: number) => {
      setRetry((current) => {
        const isSameCategory = current.categoryId === categoryId

        return {
          categoryId,
          startAfter: skipTakenSequence ?? (isSameCategory ? current.startAfter : 0),
          attempt: (isSameCategory ? current.attempt : 0) + 1,
        }
      })
    },
    [categoryId],
  )

  if (!requestKey) {
    return { status: "idle", code: null, sequence: null, error: null, regenerate }
  }

  if (!settled || settled.key !== requestKey) {
    return { status: "loading", code: null, sequence: null, error: null, regenerate }
  }

  return settled.status === "ready"
    ? { status: "ready", code: settled.result.code, sequence: settled.result.sequence, error: null, regenerate }
    : { status: "error", code: null, sequence: null, error: settled.message, regenerate }
}

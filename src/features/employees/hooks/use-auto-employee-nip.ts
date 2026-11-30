import { useCallback, useEffect, useState } from "react"

import { generateEmployeeNip } from "@/features/employees/lib/generate-employee-nip"
import { asApiError } from "@/types/api"

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

type Settled = { status: "ready"; nip: string; sequence: number; key: string } | { status: "error"; message: string; key: string }

export interface AutoEmployeeNip {
  status: "idle" | "loading" | "ready" | "error"
  nip: string | null
  sequence: number | null
  error: string | null
  /** Generates again, e.g. after a save failed because the NIP was taken meanwhile. */
  regenerate: (skipTakenSequence?: number) => void
}

/**
 * Keeps a suggested NIP for the join date while `enabled` (create form with automatic NIP on).
 * Re-runs when the date changes; stale responses are ignored.
 */
export function useAutoEmployeeNip(joinDate: string, enabled: boolean): AutoEmployeeNip {
  const [retry, setRetry] = useState<{ date: string | null; startAfter: number; attempt: number }>({ date: null, startAfter: 0, attempt: 0 })
  const [settled, setSettled] = useState<Settled | null>(null)

  const isValidDate = DATE_PATTERN.test(joinDate)
  const isRetryForDate = retry.date === joinDate
  const requestKey = enabled && isValidDate ? JSON.stringify({ joinDate, startAfter: isRetryForDate ? retry.startAfter : 0, attempt: isRetryForDate ? retry.attempt : 0 }) : null

  useEffect(() => {
    if (!requestKey) {
      return
    }

    const request = JSON.parse(requestKey) as { joinDate: string; startAfter: number }
    const controller = new AbortController()

    generateEmployeeNip(request.joinDate, controller.signal, request.startAfter)
      .then((result) => setSettled({ status: "ready", nip: result.nip, sequence: result.sequence, key: requestKey }))
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          const apiError = asApiError(error)
          const message = apiError.status === 403 ? "Akun Anda tidak dapat melihat daftar karyawan, jadi NIP tidak bisa dibuat otomatis. Isi manual." : apiError.message
          setSettled({ status: "error", message, key: requestKey })
        }
      })

    return () => controller.abort()
  }, [requestKey])

  const regenerate = useCallback(
    (skipTakenSequence?: number) => {
      setRetry((current) => {
        const isSameDate = current.date === joinDate

        return { date: joinDate, startAfter: skipTakenSequence ?? (isSameDate ? current.startAfter : 0), attempt: (isSameDate ? current.attempt : 0) + 1 }
      })
    },
    [joinDate],
  )

  if (!requestKey) {
    return { status: "idle", nip: null, sequence: null, error: null, regenerate }
  }

  if (!settled || settled.key !== requestKey) {
    return { status: "loading", nip: null, sequence: null, error: null, regenerate }
  }

  return settled.status === "ready"
    ? { status: "ready", nip: settled.nip, sequence: settled.sequence, error: null, regenerate }
    : { status: "error", nip: null, sequence: null, error: settled.message, regenerate }
}

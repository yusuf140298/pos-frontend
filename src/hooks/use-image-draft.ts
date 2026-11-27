import { useCallback, useEffect, useRef, useState } from "react"

/**
 * An unsaved image change (e.g. a store logo or an employee photo). Nothing is sent to the server until the form is saved.
 * - unchanged: show the image from the backend
 * - replace:   a new file chosen locally, previewed through an object URL
 * - remove:    the current image will be deleted on save
 */
export type ImageDraft = { kind: "unchanged" } | { kind: "replace"; file: File; previewUrl: string } | { kind: "remove" }

const UNCHANGED: ImageDraft = { kind: "unchanged" }

/**
 * Object URLs are created in the event handlers (not in render or an effect, which React
 * may run twice in development) and revoked as soon as they are replaced, discarded, or
 * the component unmounts.
 */
export function useImageDraft(serverImageUrl: string | null) {
  const [draft, setDraft] = useState<ImageDraft>(UNCHANGED)
  const activeObjectUrl = useRef<string | null>(null)

  const releaseObjectUrl = useCallback((next: string | null = null) => {
    if (activeObjectUrl.current) {
      URL.revokeObjectURL(activeObjectUrl.current)
    }

    activeObjectUrl.current = next
  }, [])

  useEffect(() => () => releaseObjectUrl(), [releaseObjectUrl])

  const selectFile = useCallback(
    (file: File) => {
      const previewUrl = URL.createObjectURL(file)
      releaseObjectUrl(previewUrl)
      setDraft({ kind: "replace", file, previewUrl })
    },
    [releaseObjectUrl],
  )

  const markForRemoval = useCallback(() => {
    releaseObjectUrl()
    setDraft({ kind: "remove" })
  }, [releaseObjectUrl])

  /** Discards the unsaved change and shows the backend image again. */
  const reset = useCallback(() => {
    releaseObjectUrl()
    setDraft(UNCHANGED)
  }, [releaseObjectUrl])

  const previewUrl = draft.kind === "replace" ? draft.previewUrl : draft.kind === "remove" ? null : serverImageUrl

  return { draft, previewUrl, hasChanges: draft.kind !== "unchanged", selectFile, markForRemoval, reset }
}

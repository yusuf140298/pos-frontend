import { useEffect, useState, type RefObject } from "react"

/**
 * True while the element is at least `minWidth` pixels wide. Use it for behavior that
 * must follow a container query (e.g. keyboard orientation), not for styling: CSS
 * container queries already handle the layout before the first measurement.
 */
export function useElementMinWidth(ref: RefObject<HTMLElement | null>, minWidth: number): boolean {
  const [isWide, setIsWide] = useState(false)

  useEffect(() => {
    const element = ref.current

    if (!element) {
      return
    }

    const observer = new ResizeObserver(([entry]) => {
      setIsWide(entry.contentRect.width >= minWidth)
    })
    observer.observe(element)

    return () => observer.disconnect()
  }, [ref, minWidth])

  return isWide
}

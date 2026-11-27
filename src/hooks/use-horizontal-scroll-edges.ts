import { useEffect, useRef, useState } from "react"

interface ScrollEdges {
  isAtStart: boolean
  isAtEnd: boolean
}

/** Tracks whether a horizontally scrollable element is scrolled to either edge. */
export function useHorizontalScrollEdges() {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState<ScrollEdges>({ isAtStart: true, isAtEnd: true })

  useEffect(() => {
    const element = ref.current

    if (!element) {
      return
    }

    const update = () => {
      const maxScrollLeft = element.scrollWidth - element.clientWidth
      setEdges({ isAtStart: element.scrollLeft <= 1, isAtEnd: element.scrollLeft >= maxScrollLeft - 1 })
    }

    update()
    element.addEventListener("scroll", update, { passive: true })
    const observer = new ResizeObserver(update)
    observer.observe(element)

    return () => {
      element.removeEventListener("scroll", update)
      observer.disconnect()
    }
  }, [])

  return { ref, ...edges }
}

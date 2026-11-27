import { useEffect } from "react"

import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"

/** "<page> · <store name>", or just the store name. */
export function useDocumentTitle(title: string | undefined): void {
  const { name } = useStoreBranding()

  useEffect(() => {
    document.title = title ? `${title} · ${name}` : name
  }, [title, name])
}

import { RefreshCw } from "lucide-react"
import { isRouteErrorResponse, useRouteError } from "react-router-dom"

import { FullPageStatus } from "@/components/shared/full-page-status"
import { Button } from "@/components/ui/button"

/** Shown while the first lazy route chunk loads. */
export function RouteHydrateFallback() {
  return <FullPageStatus isLoading title="Memuat…" />
}

/** Last-resort error screen, e.g. when a page chunk fails to download after a deployment. */
export function RouteErrorBoundary() {
  const error = useRouteError()

  if (import.meta.env.DEV) {
    console.error(error)
  }

  const description = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : "Terjadi kesalahan saat memuat halaman ini. Muat ulang lalu coba lagi."

  return (
    <FullPageStatus
      title="Halaman tidak dapat ditampilkan"
      description={description}
      action={
        <Button onClick={() => window.location.reload()} className="h-10 gap-2 rounded-xl px-4 shadow-brand">
          <RefreshCw className="size-4" aria-hidden="true" />
          Muat ulang halaman
        </Button>
      }
    />
  )
}

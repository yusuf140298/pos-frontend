import { RefreshCw } from "lucide-react"
import { Navigate, Outlet, useLocation } from "react-router-dom"

import { FullPageStatus } from "@/components/shared/full-page-status"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"

/**
 * Only renders its child routes for an authenticated user.
 * Unauthenticated users go to /login, remembering where they wanted to go.
 */
export function ProtectedRoute() {
  const { status, retrySessionCheck } = useAuth()
  const location = useLocation()

  if (status === "checking") {
    return <FullPageStatus isLoading title="Memeriksa sesi Anda" description="Mohon tunggu sebentar…" />
  }

  if (status === "error") {
    return (
      <FullPageStatus
        title="Server tidak dapat dihubungi"
        description="Sesi Anda belum dapat diverifikasi. Periksa koneksi atau coba lagi sebentar lagi."
        action={
          <Button onClick={retrySessionCheck} className="h-10 gap-2 rounded-xl px-4 shadow-brand">
            <RefreshCw className="size-4" aria-hidden="true" />
            Coba lagi
          </Button>
        }
      />
    )
  }

  if (status !== "authenticated") {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}

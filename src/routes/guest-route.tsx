import { Navigate, Outlet, useLocation, type Location } from "react-router-dom"

import { FullPageStatus } from "@/components/shared/full-page-status"
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"
import { useAuth } from "@/features/auth/hooks/use-auth"

function redirectTarget(state: unknown): string {
  const from = (state as { from?: Location } | null)?.from

  if (from?.pathname && from.pathname !== "/login") {
    return `${from.pathname}${from.search}${from.hash}`
  }

  return DEFAULT_AUTHENTICATED_PATH
}

/**
 * Pages for signed-out users only (login). Authenticated users are sent onwards.
 * A stored session that cannot be verified (status "error") still shows the login page.
 */
export function GuestRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === "checking") {
    return <FullPageStatus isLoading title="Memeriksa sesi Anda" description="Mohon tunggu sebentar…" />
  }

  if (status === "authenticated") {
    return <Navigate to={redirectTarget(location.state)} replace />
  }

  return <Outlet />
}

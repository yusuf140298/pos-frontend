import { useState } from "react"
import { ShieldAlert } from "lucide-react"
import { Link, Outlet, useLocation } from "react-router-dom"

import { AppBreadcrumb } from "@/components/layout/app-breadcrumb"
import { AppHeader } from "@/components/layout/app-header"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { MobileSidebar } from "@/components/layout/mobile-sidebar"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useDocumentTitle } from "@/hooks/use-document-title"
import { useRouteHandle } from "@/hooks/use-route-handle"
import { useSidebarState } from "@/hooks/use-sidebar-state"

/**
 * Shell for every authenticated page: sidebar, header and content container.
 * Page title and permission come from the matched route's `handle`.
 */
export function AdminLayout() {
  const { isCollapsed, toggle } = useSidebarState()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const { can } = useAuth()
  const handle = useRouteHandle()
  const { pathname } = useLocation()

  useDocumentTitle(handle?.title)

  const isAllowed = can(handle?.permission)

  return (
    <TooltipProvider delayDuration={150}>
      <a
        href="#main-content"
        className="fixed top-3 left-3 z-50 -translate-y-20 rounded-xl bg-card px-4 py-2.5 text-sm font-semibold text-brand-dark shadow-soft ring-2 ring-ring transition-transform focus-visible:translate-y-0 focus-visible:outline-none"
      >
        Langsung ke konten utama
      </a>

      <div className="flex min-h-svh bg-background">
        <AppSidebar collapsed={isCollapsed} />
        <MobileSidebar open={isMobileSidebarOpen} onOpenChange={setIsMobileSidebarOpen} />

        <div className="flex min-w-0 flex-1 flex-col">
          <AppHeader
            isSidebarCollapsed={isCollapsed}
            onToggleSidebar={toggle}
            onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          />

          <main id="main-content" tabIndex={-1} className="mx-auto outline-none w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {/* The header breadcrumb is hidden on phones, so show it above the content there. */}
            <AppBreadcrumb className="mb-4 md:hidden" />

            {/* Keyed by path so each page fades in on navigation (instant with reduced motion). */}
            <div key={pathname} className="animate-in duration-300 ease-out fade-in-0 slide-in-from-bottom-1">
              {isAllowed ? (
                <Outlet />
              ) : (
                <div className="rounded-2xl border border-border bg-card">
                  <EmptyState
                    icon={ShieldAlert}
                    title="Akses dibatasi"
                    description="Akun Anda tidak memiliki izin untuk membuka halaman ini. Hubungi administrator jika Anda memerlukan akses."
                    action={
                      <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                        <Link to={DEFAULT_AUTHENTICATED_PATH}>Kembali ke Dashboard</Link>
                      </Button>
                    }
                    className="py-20"
                  />
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </TooltipProvider>
  )
}

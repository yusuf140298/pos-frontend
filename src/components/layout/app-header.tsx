import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react"

import { AppBreadcrumb } from "@/components/layout/app-breadcrumb"
import { HeaderSearch } from "@/components/layout/header-search"
import { NotificationButton } from "@/components/layout/notification-button"
import { UserDropdown } from "@/components/layout/user-dropdown"
import { AppLogoMark } from "@/components/shared/app-logo"
import { Button } from "@/components/ui/button"

interface AppHeaderProps {
  isSidebarCollapsed: boolean
  onToggleSidebar: () => void
  onOpenMobileSidebar: () => void
}

export function AppHeader({ isSidebarCollapsed, onToggleSidebar, onOpenMobileSidebar }: AppHeaderProps) {
  const DesktopToggleIcon = isSidebarCollapsed ? PanelLeftOpen : PanelLeftClose

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border/80 bg-background/85 px-3 backdrop-blur-md sm:gap-3 sm:px-6">
      {/* Mobile: open drawer */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onOpenMobileSidebar}
        aria-label="Buka menu navigasi"
        className="size-10 rounded-xl text-stone-600 hover:bg-brand-light hover:text-brand-dark md:hidden"
      >
        <Menu className="size-5" aria-hidden="true" />
      </Button>

      {/* md+: collapse / expand sidebar */}
      <Button
        variant="ghost"
        size="icon"
        onClick={onToggleSidebar}
        aria-label={isSidebarCollapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
        aria-pressed={!isSidebarCollapsed}
        className="hidden size-10 rounded-xl text-stone-500 hover:bg-brand-light hover:text-brand-dark md:inline-flex"
      >
        <DesktopToggleIcon className="size-4.5" aria-hidden="true" />
      </Button>

      <AppLogoMark className="size-8 rounded-lg md:hidden" />

      <span aria-hidden="true" className="hidden h-6 w-px bg-border md:block" />

      <AppBreadcrumb className="hidden md:block" />

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <HeaderSearch />
        <NotificationButton />
        <span aria-hidden="true" className="mx-1 hidden h-6 w-px bg-border sm:block" />
        <UserDropdown />
      </div>
    </header>
  )
}

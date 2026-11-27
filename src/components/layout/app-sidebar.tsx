import { SidebarBrand, SidebarNav } from "@/components/layout/sidebar-nav"
import { useNavigation } from "@/features/auth/hooks/use-navigation"
import { cn } from "@/lib/utils"

interface AppSidebarProps {
  collapsed: boolean
}

/** Desktop/tablet sidebar (md and up). Mobile uses <MobileSidebar>. */
export function AppSidebar({ collapsed }: AppSidebarProps) {
  const groups = useNavigation()

  return (
    <aside
      data-collapsed={collapsed}
      className={cn(
        "sticky top-0 hidden h-svh shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 ease-out md:flex",
        collapsed ? "w-[76px]" : "w-64",
      )}
    >
      <div className={cn("border-b border-border/70", collapsed ? "px-3" : "px-4")}>
        <SidebarBrand collapsed={collapsed} />
      </div>

      <div className={cn("flex-1 overflow-x-hidden overflow-y-auto py-5", collapsed ? "px-3" : "px-4")}>
        <SidebarNav groups={groups} collapsed={collapsed} />
      </div>
    </aside>
  )
}

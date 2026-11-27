import { SidebarBrand, SidebarNav } from "@/components/layout/sidebar-nav"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useNavigation } from "@/features/auth/hooks/use-navigation"

interface MobileSidebarProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Navigation drawer for small screens (below md). */
export function MobileSidebar({ open, onOpenChange }: MobileSidebarProps) {
  const groups = useNavigation()

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[288px] gap-0 border-r-border p-0 sm:max-w-[288px]">
        <SheetHeader className="border-b border-border/70 px-4 py-0">
          <SheetTitle className="sr-only">Navigasi</SheetTitle>
          <SheetDescription className="sr-only">Menu utama aplikasi</SheetDescription>
          <SidebarBrand />
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <SidebarNav groups={groups} onNavigate={() => onOpenChange(false)} />
        </div>
      </SheetContent>
    </Sheet>
  )
}

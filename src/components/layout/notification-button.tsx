import { Bell, BellOff } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

/** Notification center placeholder: there is no notification API yet, so it shows an empty state. */
export function NotificationButton() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Notifikasi"
          className="size-10 rounded-xl text-stone-500 hover:bg-brand-light hover:text-brand-dark aria-expanded:bg-brand-light aria-expanded:text-brand-dark"
        >
          <Bell className="size-4.5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-80 max-w-[calc(100vw-2rem)] rounded-xl p-0">
        <DropdownMenuLabel className="px-4 py-3 text-sm font-semibold text-foreground">Notifikasi</DropdownMenuLabel>
        <DropdownMenuSeparator className="m-0" />
        <EmptyState
          icon={BellOff}
          title="Belum ada notifikasi"
          description="Notifikasi akan muncul di sini setelah modul notifikasi terhubung ke API."
          className="py-8"
        />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

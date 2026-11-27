import { useState } from "react"
import { ChevronDown, Loader2, LogOut, Settings, UserRound } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { getUserInitials, getUserSubtitle } from "@/features/auth/lib/user-display"

export function UserDropdown() {
  const { user, logout, can } = useAuth()
  const navigate = useNavigate()
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setIsLoggingOut(true)

    const { revokedOnServer } = await logout()

    if (revokedOnServer) {
      toast.success("Anda telah keluar", { id: "logout" })
    } else {
      toast.warning("Keluar dari perangkat ini", {
        id: "logout",
        description: "Server tidak dapat mengonfirmasi logout. Token sesi Anda akan kedaluwarsa dengan sendirinya.",
      })
    }
    // The auth state is now "unauthenticated", so <ProtectedRoute> redirects to /login.
  }

  const primaryRole = user?.roles?.[0]

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="Buka menu pengguna"
        className="flex items-center gap-2.5 rounded-xl p-1 text-left transition-colors outline-none hover:bg-stone-100 focus-visible:ring-2 focus-visible:ring-ring aria-expanded:bg-stone-100 sm:pr-2.5"
      >
        <Avatar className="size-9 rounded-xl after:rounded-xl">
          {user?.employee?.photo_url && (
            <AvatarImage src={user.employee.photo_url} alt="" className="rounded-xl object-cover" />
          )}
          <AvatarFallback className="rounded-xl bg-brand-soft text-[13px] font-semibold text-brand-dark">
            {getUserInitials(user)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden min-w-0 flex-col leading-tight lg:flex">
          <span className="max-w-40 truncate text-sm font-semibold text-foreground">{user?.name}</span>
          <span className="max-w-40 truncate text-xs text-muted-foreground">
            {primaryRole ?? getUserSubtitle(user)}
          </span>
        </span>
        <ChevronDown className="hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-xl p-1.5">
        <DropdownMenuLabel className="px-2.5 py-2 font-normal">
          <p className="truncate text-sm font-semibold text-foreground">{user?.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
          {user?.roles && user.roles.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-md bg-brand-light px-1.5 py-0.5 text-[11px] font-medium text-brand-dark ring-1 ring-brand-soft ring-inset"
                >
                  {role}
                </span>
              ))}
            </div>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem
            className="h-9 gap-2.5 rounded-lg px-2.5"
            onSelect={() => navigate("/profile")}
          >
            <UserRound className="size-4" aria-hidden="true" />
            Profil Saya
          </DropdownMenuItem>
          {can("settings.view") && (
            <DropdownMenuItem className="h-9 gap-2.5 rounded-lg px-2.5" onSelect={() => navigate("/settings")}>
              <Settings className="size-4" aria-hidden="true" />
              Pengaturan
            </DropdownMenuItem>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={isLoggingOut}
          className="h-9 gap-2.5 rounded-lg px-2.5"
          onSelect={(event) => {
            // Keep the menu open so the loading state stays visible until the session ends.
            event.preventDefault()
            void handleLogout()
          }}
        >
          {isLoggingOut ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="size-4" aria-hidden="true" />
          )}
          {isLoggingOut ? "Sedang keluar…" : "Keluar"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

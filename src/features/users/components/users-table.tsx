import type { ReactNode } from "react"
import { Crown, MoveHorizontal, Pencil, Trash2 } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { getUserInitials } from "@/features/auth/lib/user-display"
import { EmployeeStatusBadge } from "@/features/employees/components/employee-status-badge"
import { isEmployeeStatus } from "@/features/employees/config/employee-status"
import { SUPER_ADMIN_ROLE } from "@/features/users/lib/user-access"
import { useHorizontalScrollEdges } from "@/hooks/use-horizontal-scroll-edges"
import { formatDateTime } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ManagedUser } from "@/types/user"

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })

interface UsersTableProps {
  items: ManagedUser[]
  canUpdate: boolean
  canDelete: boolean
  isSelf: (user: ManagedUser) => boolean
  canManage: (user: ManagedUser) => boolean
  onEdit: (user: ManagedUser) => void
  onDelete: (user: ManagedUser) => void
  highlightedId: number | null
}

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const stickyCellClassName = "sticky z-10 bg-card transition-colors group-hover/row:bg-stone-50"
const leftShadow = "shadow-[6px_0_8px_-6px_rgb(23_23_23/0.15)]"
const rightShadow = "shadow-[-6px_0_8px_-6px_rgb(23_23_23/0.15)]"

/**
 * User accounts in a wide, horizontally scrollable table. The user column stays pinned on the
 * left and the actions on the right. Actions the API would refuse are disabled with a reason.
 */
export function UsersTable({ items, canUpdate, canDelete, isSelf, canManage, onEdit, onDelete, highlightedId }: UsersTableProps) {
  const { ref, isAtStart, isAtEnd } = useHorizontalScrollEdges()
  const hasActions = canUpdate || canDelete

  return (
    <div>
      <div className="relative">
        <div
          ref={ref}
          role="region"
          aria-label="Tabel user, dapat digeser ke samping"
          tabIndex={0}
          className="overflow-x-auto overscroll-x-contain outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <table className="w-full min-w-[1040px] caption-bottom text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className={cn(headClassName, "sticky left-0 z-20 w-[260px] pl-5", !isAtStart && leftShadow)}>Pengguna</TableHead>
                <TableHead className={cn(headClassName, "w-[220px]")}>Email login</TableHead>
                <TableHead className={cn(headClassName, "w-[200px]")}>Karyawan</TableHead>
                <TableHead className={cn(headClassName, "w-[200px]")}>Role</TableHead>
                <TableHead className={cn(headClassName, "w-[150px]")}>Status</TableHead>
                <TableHead className={cn(headClassName, "w-[120px]")}>Dibuat</TableHead>
                {hasActions && (
                  <TableHead className={cn(headClassName, "sticky right-0 z-20 w-[104px] pr-5 text-right", !isAtEnd && rightShadow)}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((user) => {
                const isHighlighted = user.id === highlightedId
                const employee = user.employee
                const createdAt = user.created_at ? new Date(user.created_at) : null
                const isManageable = canManage(user)
                const isOwnAccount = isSelf(user)

                return (
                  <TableRow key={user.id} className={cn("group/row hover:bg-stone-50", isHighlighted && "animate-row-highlight")}>
                    <TableCell className={cn(stickyCellClassName, "left-0 py-3 pl-5", isHighlighted && "animate-row-highlight", !isAtStart && leftShadow)}>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-10 rounded-xl after:rounded-xl">
                          {employee?.photo_url && <AvatarImage src={employee.photo_url} alt="" className="rounded-xl object-cover" />}
                          <AvatarFallback className="rounded-xl bg-brand-soft text-[13px] font-semibold text-brand-dark">
                            {getUserInitials(user)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5">
                            <span className="max-w-[160px] truncate font-medium text-foreground" title={user.name}>
                              {user.name}
                            </span>
                            {isOwnAccount && (
                              <span className="shrink-0 rounded bg-brand-light px-1.5 py-px text-[10px] font-semibold text-brand-dark">Anda</span>
                            )}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{user.username ? `@${user.username}` : "—"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <span className="block max-w-[200px] truncate text-foreground" title={user.email}>
                        {user.email}
                      </span>
                    </TableCell>
                    <TableCell className="py-3">
                      {employee ? (
                        <>
                          <p className="font-mono text-xs text-foreground">{employee.nip ?? "—"}</p>
                          <p className="max-w-[180px] truncate text-xs text-muted-foreground">
                            {[employee.position?.name, employee.job_title?.name].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground italic">Tidak terhubung</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3">
                      <RoleBadges roles={user.roles ?? []} />
                    </TableCell>
                    <TableCell className="py-3">
                      {employee && isEmployeeStatus(employee.status) ? (
                        <div className="space-y-1">
                          <EmployeeStatusBadge status={employee.status} />
                          <p className={cn("text-[11px]", employee.status === "active" ? "text-muted-foreground" : "text-amber-700")}>
                            {employee.status === "active" ? "Dapat login" : "Login ditutup"}
                          </p>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="py-3 text-muted-foreground tabular-nums">
                      {createdAt ? (
                        <time dateTime={user.created_at ?? undefined} title={formatDateTime(user.created_at) ?? undefined}>
                          {dateFormatter.format(createdAt)}
                        </time>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    {hasActions && (
                      <TableCell className={cn(stickyCellClassName, "right-0 py-3 pr-5", isHighlighted && "animate-row-highlight", !isAtEnd && rightShadow)}>
                        <div className="flex items-center justify-end gap-1">
                          {canUpdate && (
                            <ActionButton
                              label={`Edit user ${user.name}`}
                              tooltip={isManageable ? "Edit" : "Akun Super Admin hanya dapat dikelola oleh Super Admin"}
                              disabled={!isManageable}
                              onClick={() => onEdit(user)}
                              className="hover:bg-brand-light hover:text-brand-dark"
                            >
                              <Pencil className="size-4" aria-hidden="true" />
                            </ActionButton>
                          )}
                          {canDelete && (
                            <ActionButton
                              label={`Hapus user ${user.name}`}
                              tooltip={
                                isOwnAccount
                                  ? "Anda tidak dapat menghapus akun sendiri"
                                  : isManageable
                                    ? "Hapus"
                                    : "Akun Super Admin hanya dapat dikelola oleh Super Admin"
                              }
                              disabled={isOwnAccount || !isManageable}
                              onClick={() => onDelete(user)}
                              className="hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </ActionButton>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        </div>

        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-stone-950/[0.04] to-transparent transition-opacity duration-200",
            isAtEnd ? "opacity-0" : "opacity-100",
            hasActions && "right-[104px]",
          )}
        />
      </div>
      {!isAtEnd && (
        <p className="flex items-center gap-1.5 border-t border-border px-5 py-2 text-xs text-muted-foreground animate-in fade-in-0 duration-200 xl:hidden">
          <MoveHorizontal className="size-3.5" aria-hidden="true" />
          Geser tabel ke samping untuk melihat kolom lainnya.
        </p>
      )}
    </div>
  )
}

const MAX_ROLE_BADGES = 2

function RoleBadges({ roles }: { roles: string[] }) {
  if (roles.length === 0) {
    return <span className="text-xs text-muted-foreground italic">Tanpa role</span>
  }

  const visible = roles.slice(0, MAX_ROLE_BADGES)
  const hidden = roles.slice(MAX_ROLE_BADGES)

  return (
    <div className="flex flex-wrap items-center gap-1">
      {visible.map((role) => (
        <span
          key={role}
          className={cn(
            "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
            role === SUPER_ADMIN_ROLE ? "bg-stone-900 text-amber-200 ring-stone-900" : "bg-brand-light text-brand-dark ring-brand-soft",
          )}
        >
          {role === SUPER_ADMIN_ROLE && <Crown className="size-3" aria-hidden="true" />}
          {role}
        </span>
      ))}
      {hidden.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="rounded-md px-1 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
              +{hidden.length}
            </span>
          </TooltipTrigger>
          <TooltipContent>{hidden.join(", ")}</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

interface ActionButtonProps {
  label: string
  tooltip: string
  disabled: boolean
  onClick: () => void
  className: string
  children: ReactNode
}

/** Icon button whose tooltip also explains why it is disabled (wrapped so hover still works). */
function ActionButton({ label, tooltip, disabled, onClick, className, children }: ActionButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={disabled ? 0 : -1} className="inline-flex rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Button
            variant="ghost"
            size="icon"
            aria-label={disabled ? `${label} (${tooltip})` : label}
            onClick={onClick}
            disabled={disabled}
            className={cn("size-9 rounded-lg text-stone-500", className)}
          >
            {children}
          </Button>
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-60 text-center">{tooltip}</TooltipContent>
    </Tooltip>
  )
}

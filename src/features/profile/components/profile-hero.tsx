import { AtSign, BriefcaseBusiness, Loader2, RefreshCw, ShieldCheck } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { getUserInitials } from "@/features/auth/lib/user-display"
import type { AuthUser } from "@/features/auth/types/auth.types"
import { EmployeeStatusBadge } from "@/features/employees/components/employee-status-badge"
import { isEmployeeStatus } from "@/features/employees/config/employee-status"

interface ProfileHeroProps {
  user: AuthUser
  isRefreshing: boolean
  onRefresh: () => void
}

/** Identity header: photo, name, placement, username, roles and employment status. */
export function ProfileHero({ user, isRefreshing, onRefresh }: ProfileHeroProps) {
  const employee = user.employee
  const placement = [employee?.job_title?.name, employee?.position?.name].filter(Boolean).join(" · ")
  const roles = user.roles ?? []

  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-28 overflow-hidden bg-brand-light/70 sm:h-32">
        <div className="absolute -top-20 -right-10 size-64 rounded-full bg-brand-soft blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(194_65_12/0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgb(194_65_12/0.06)_1px,transparent_1px)] mask-[linear-gradient(to_left,black,transparent)] bg-size-[28px_28px]" />
      </div>

      <div className="flex flex-col gap-5 px-5 pt-14 pb-6 sm:px-8 sm:pt-16 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <Avatar className="size-24 rounded-2xl shadow-soft ring-4 ring-card after:rounded-2xl sm:size-28">
            {employee?.photo_url && <AvatarImage src={employee.photo_url} alt={`Foto ${user.name}`} className="rounded-2xl object-cover" />}
            <AvatarFallback className="rounded-2xl bg-brand-soft text-3xl font-semibold text-brand-dark">
              {getUserInitials(user)}
            </AvatarFallback>
          </Avatar>

          <div className="min-w-0 space-y-2 sm:pb-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-[28px]">{user.name}</h1>
              {employee && isEmployeeStatus(employee.status) && <EmployeeStatusBadge status={employee.status} />}
            </div>

            <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              {placement && (
                <li className="flex items-center gap-1.5">
                  <BriefcaseBusiness className="size-4 text-stone-400" aria-hidden="true" />
                  {placement}
                </li>
              )}
              {user.username && (
                <li className="flex items-center gap-1.5">
                  <AtSign className="size-4 text-stone-400" aria-hidden="true" />
                  {user.username}
                </li>
              )}
            </ul>

            {roles.length > 0 && (
              <ul aria-label="Role" className="flex flex-wrap gap-1.5 pt-0.5">
                {roles.map((role) => (
                  <li
                    key={role}
                    className="inline-flex items-center gap-1 rounded-md bg-brand-light px-2 py-0.5 text-xs font-medium text-brand-dark ring-1 ring-brand-soft ring-inset"
                  >
                    <ShieldCheck className="size-3" aria-hidden="true" />
                    {role}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <Button
          variant="outline"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-10 gap-2 self-start rounded-xl bg-card px-4 md:self-auto"
        >
          {isRefreshing ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
          {isRefreshing ? "Memuat ulang…" : "Muat ulang data"}
        </Button>
      </div>
    </section>
  )
}

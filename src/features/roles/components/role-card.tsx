import { ChevronRight, Crown, KeyRound, Lock, ShieldCheck, Users } from "lucide-react"

import { groupPermissions } from "@/lib/permission-labels"
import { cn } from "@/lib/utils"
import type { Role } from "@/types/role"

const MAX_MODULE_CHIPS = 4
const numberFormatter = new Intl.NumberFormat("id-ID")

interface RoleCardProps {
  role: Role
  /** Size of the permission catalog, for the coverage bar; null while unknown. */
  catalogSize: number | null
  isSelected: boolean
  onSelect: (role: Role) => void
  isHighlighted: boolean
}

/**
 * One role as a clickable card: users, number of permissions, the modules it covers and
 * how much of the catalog that is. Clicking opens the permission panel on the right.
 */
export function RoleCard({ role, catalogSize, isSelected, onSelect, isHighlighted }: RoleCardProps) {
  const permissions = role.permissions ?? []
  const modules = groupPermissions(permissions)
  const visibleModules = modules.slice(0, MAX_MODULE_CHIPS)
  const hiddenModuleCount = modules.length - visibleModules.length
  const coverage = role.is_protected ? 1 : catalogSize ? Math.min(permissions.length / catalogSize, 1) : null
  const Icon = role.is_protected ? Crown : ShieldCheck

  return (
    <button
      type="button"
      onClick={() => onSelect(role)}
      aria-haspopup="dialog"
      aria-expanded={isSelected}
      aria-label={`Lihat hak akses role ${role.name}`}
      className={cn(
        "group/role flex h-full w-full flex-col rounded-2xl border bg-card p-5 text-left transition-all duration-200 outline-none",
        "hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-soft focus-visible:ring-4 focus-visible:ring-ring/20 active:translate-y-0",
        isSelected ? "border-brand shadow-soft ring-2 ring-brand/20" : "border-border",
        isHighlighted && "animate-row-highlight",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-colors",
            role.is_protected
              ? "bg-stone-900 text-amber-300 ring-stone-900"
              : "bg-brand-light text-brand ring-brand-soft group-hover/role:bg-brand group-hover/role:text-white",
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-[15px] font-semibold text-foreground">{role.name}</p>
            {role.is_protected && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 text-[11px] font-medium text-stone-600 ring-1 ring-stone-200 ring-inset">
                <Lock className="size-3" aria-hidden="true" />
                Sistem
              </span>
            )}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden="true" />
              {role.users_count === undefined ? "—" : `${numberFormatter.format(role.users_count)} user`}
            </span>
            <span className="inline-flex items-center gap-1">
              <KeyRound className="size-3.5" aria-hidden="true" />
              {role.is_protected ? "Semua akses" : `${numberFormatter.format(permissions.length)} izin`}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex min-h-6 flex-wrap gap-1.5">
        {role.is_protected ? (
          <span className="text-xs text-muted-foreground">Melewati semua pemeriksaan izin.</span>
        ) : modules.length === 0 ? (
          <span className="text-xs text-muted-foreground italic">Belum ada hak akses.</span>
        ) : (
          <>
            {visibleModules.map((module) => (
              <span
                key={module.module}
                className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 ring-1 ring-stone-200 ring-inset"
              >
                {module.label}
              </span>
            ))}
            {hiddenModuleCount > 0 && (
              <span className="rounded-md px-1.5 py-0.5 text-xs font-medium text-muted-foreground">+{hiddenModuleCount}</span>
            )}
          </>
        )}
      </div>

      <div className="mt-auto pt-5">
        {coverage !== null && (
          <div className="mb-3 flex items-center gap-3">
            <div
              role="meter"
              aria-label="Cakupan hak akses"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(coverage * 100)}
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100"
            >
              <div
                className={cn("h-full rounded-full transition-[width] duration-500 ease-out", role.is_protected ? "bg-stone-900" : "bg-brand")}
                style={{ width: `${Math.max(coverage * 100, coverage > 0 ? 4 : 0)}%` }}
              />
            </div>
            <span className="w-9 text-right text-xs font-medium text-muted-foreground tabular-nums">{Math.round(coverage * 100)}%</span>
          </div>
        )}
        <span className="flex items-center justify-between border-t border-border pt-3 text-sm font-medium text-brand-dark">
          Lihat hak akses
          <ChevronRight className="size-4 transition-transform duration-200 group-hover/role:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </button>
  )
}

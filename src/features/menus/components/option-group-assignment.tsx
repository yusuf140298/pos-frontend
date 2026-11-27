import { ArrowDown, ArrowUp, ListPlus, Plus, RefreshCw, X } from "lucide-react"
import { Link } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { TypeBadge } from "@/features/menus/components/menu-list-ui"
import { describeSelectionRule, optionGroupTypeDefinition, optionGroupTypes } from "@/features/menus/config/menu-types"
import type { OptionsState } from "@/features/menus/hooks/use-menu-options"
import { cn } from "@/lib/utils"
import type { MenuOptionGroup } from "@/types/menu"

interface OptionGroupAssignmentProps {
  /** Assigned groups in the order shown to the cashier. */
  assigned: MenuOptionGroup[]
  onChange: (groups: MenuOptionGroup[]) => void
  available: OptionsState<MenuOptionGroup>
  /** Without menus.manage_option_groups the list is read-only. */
  canManage: boolean
  disabled: boolean
}

/**
 * Add-on and condiment groups offered with a menu, in order. Only active groups can be
 * added; an assigned group that was deactivated since is shown and dropped on save.
 */
export function OptionGroupAssignment({ assigned, onChange, available, canManage, disabled }: OptionGroupAssignmentProps) {
  const assignedIds = new Set(assigned.map((group) => group.id))
  const addable = available.items.filter((group) => group.is_active && !assignedIds.has(group.id))
  const isEditable = canManage && !disabled

  const move = (index: number, delta: number) => {
    const next = [...assigned]
    const [group] = next.splice(index, 1)
    next.splice(index + delta, 0, group)
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {assigned.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border px-4 py-8 text-center">
          <ListPlus className="size-6 text-stone-300" aria-hidden="true" />
          <p className="text-sm text-muted-foreground">Belum ada menu tambahan atau pendukung untuk menu ini.</p>
        </div>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-xl border border-border">
          {assigned.map((group, index) => {
            const type = optionGroupTypeDefinition(group.type)
            const optionNames = (group.options ?? []).filter((option) => option.is_active).map((option) => option.name)

            return (
              <li key={group.id} className={cn("flex items-center gap-3 px-3.5 py-3 animate-in fade-in-0 duration-200", !group.is_active && "bg-amber-50/60")}>
                <span className="w-5 shrink-0 text-center text-xs font-semibold text-muted-foreground tabular-nums">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-foreground">{group.name}</span>
                    <TypeBadge icon={type.icon} label={type.label} className={type.badgeClassName} />
                    <span className="text-xs text-muted-foreground">{describeSelectionRule(group)}</span>
                  </div>
                  {!group.is_active ? (
                    <p className="mt-0.5 text-xs text-amber-800">Grup ini sudah nonaktif dan akan dilepas dari menu saat disimpan.</p>
                  ) : (
                    optionNames.length > 0 && <p className="mt-0.5 truncate text-xs text-muted-foreground">{optionNames.join(", ")}</p>
                  )}
                </div>
                {isEditable && (
                  <div className="flex shrink-0 items-center gap-0.5">
                    <Button type="button" variant="ghost" size="icon" aria-label={`Naikkan ${group.name}`} disabled={index === 0} onClick={() => move(index, -1)} className="size-8 rounded-lg text-stone-500">
                      <ArrowUp className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Turunkan ${group.name}`}
                      disabled={index === assigned.length - 1}
                      onClick={() => move(index, 1)}
                      className="size-8 rounded-lg text-stone-500"
                    >
                      <ArrowDown className="size-4" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Lepas ${group.name}`}
                      onClick={() => onChange(assigned.filter((item) => item.id !== group.id))}
                      className="size-8 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      )}

      {canManage ? (
        <div className="flex flex-wrap items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" disabled={disabled || available.status !== "success" || addable.length === 0} className="h-10 gap-2 rounded-xl px-4">
                <Plus className="size-4" aria-hidden="true" />
                Pasang grup
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 w-80 overflow-y-auto">
              {optionGroupTypes.map((type, typeIndex) => {
                const groups = addable.filter((group) => group.type === type.value)

                if (groups.length === 0) {
                  return null
                }

                return (
                  <DropdownMenuGroup key={type.value}>
                    {typeIndex > 0 && <DropdownMenuSeparator />}
                    <DropdownMenuLabel className="text-xs text-muted-foreground">{type.label}</DropdownMenuLabel>
                    {groups.map((group) => (
                      <DropdownMenuItem key={group.id} onSelect={() => onChange([...assigned, group])} className="flex flex-col items-start gap-0.5">
                        <span className="font-medium">{group.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {describeSelectionRule(group)} · {group.options_count ?? 0} pilihan
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>

          {available.status === "error" && (
            <button type="button" onClick={available.retry} className="inline-flex items-center gap-1 text-xs font-medium text-red-700 underline-offset-4 hover:underline">
              <RefreshCw className="size-3" aria-hidden="true" />
              Daftar grup gagal dimuat, coba lagi
            </button>
          )}
          {available.status === "forbidden" && <p className="text-xs text-muted-foreground">Akun Anda tidak dapat melihat daftar grup tambahan & pendukung.</p>}
          {available.status === "success" && available.items.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Belum ada grup.{" "}
              <Link to="/menu-option-groups" className="font-medium text-brand-dark underline-offset-4 hover:underline">
                Buat grup tambahan & pendukung
              </Link>
            </p>
          )}
          {available.status === "success" && available.items.length > 0 && addable.length === 0 && <p className="text-xs text-muted-foreground">Semua grup aktif sudah terpasang.</p>}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Akun Anda hanya dapat melihat grup yang terpasang.</p>
      )}
    </div>
  )
}

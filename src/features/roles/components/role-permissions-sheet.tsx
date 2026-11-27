import { useMemo, useState } from "react"
import {
  CircleAlert,
  Crown,
  Eye,
  Info,
  Loader2,
  Pencil,
  RefreshCw,
  Save,
  Search,
  SearchX,
  ShieldCheck,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { PermissionCatalog } from "@/features/roles/hooks/use-permission-catalog"
import { describeRoleError } from "@/features/roles/lib/role-errors"
import { groupPermissions, type PermissionGroup } from "@/lib/permission-labels"
import { cn } from "@/lib/utils"
import { roleService } from "@/services/role.service"
import type { Role } from "@/types/role"

const numberFormatter = new Intl.NumberFormat("id-ID")

interface RolePermissionsSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: Role | null
  catalog: PermissionCatalog
  canUpdate: boolean
  canDelete: boolean
  onSaved: (role: Role) => void
  onRename: (role: Role) => void
  onDelete: (role: Role) => void
}

/**
 * Right-hand overlay panel with the role's permissions, grouped per module. Users with
 * role.update can tick permissions and save them in one request (PUT /roles/{id}/permissions).
 * Render it with a new `key` for each role so the draft starts from that role.
 */
export function RolePermissionsSheet({
  open,
  onOpenChange,
  role,
  catalog,
  canUpdate,
  canDelete,
  onSaved,
  onRename,
  onDelete,
}: RolePermissionsSheetProps) {
  const [draft, setDraft] = useState<Set<string>>(() => new Set(role?.permissions ?? []))
  const [saved, setSaved] = useState<Set<string>>(() => new Set(role?.permissions ?? []))
  const [filter, setFilter] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [isDiscardPromptOpen, setIsDiscardPromptOpen] = useState(false)

  const isProtected = Boolean(role?.is_protected)
  const isEditable = canUpdate && !isProtected && catalog.status === "success"
  const hasRoleActions = !isProtected && (canUpdate || canDelete)

  /** Catalog when available; otherwise the role's own permissions (read-only view). */
  const groups = useMemo(() => {
    const names = catalog.status === "success" ? catalog.names : [...saved]

    return groupPermissions(names)
  }, [catalog.status, catalog.names, saved])

  const visibleGroups = useMemo(() => filterGroups(groups, filter), [groups, filter])

  const added = [...draft].filter((name) => !saved.has(name))
  const removed = [...saved].filter((name) => !draft.has(name))
  const changeCount = added.length + removed.length
  const hasChanges = changeCount > 0

  if (!role) {
    return null
  }

  const requestClose = (nextOpen: boolean) => {
    if (nextOpen || isSaving) {
      return
    }

    if (hasChanges) {
      setIsDiscardPromptOpen(true)

      return
    }

    onOpenChange(false)
  }

  const toggle = (names: string[], isChecked: boolean) => {
    setSaveError(null)
    setDraft((current) => {
      const next = new Set(current)

      for (const name of names) {
        if (isChecked) {
          next.add(name)
        } else {
          next.delete(name)
        }
      }

      return next
    })
  }

  const handleSave = async () => {
    setIsSaving(true)
    setSaveError(null)

    try {
      const updated = await roleService.syncPermissions(role.id, [...draft].sort())
      const fresh = new Set(updated.permissions ?? [])
      setSaved(fresh)
      setDraft(new Set(fresh))
      toast.success("Hak akses disimpan", {
        id: "role-permissions-save",
        description: `${updated.name} · ${numberFormatter.format(fresh.size)} izin`,
      })
      onSaved(updated)
    } catch (error) {
      setSaveError(describeRoleError(error, "Hak akses gagal disimpan. Silakan coba lagi."))
    } finally {
      setIsSaving(false)
    }
  }

  const grantedCount = isProtected ? null : draft.size
  const totalCount = catalog.status === "success" ? catalog.names.length : null

  return (
    <>
      <Sheet open={open} onOpenChange={requestClose}>
        <SheetContent
          side="right"
          className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
          onEscapeKeyDown={(event) => {
            if (isSaving) {
              event.preventDefault()
            }
          }}
        >
          {/* Header */}
          <SheetHeader className="gap-3 border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <div className="flex items-start gap-3 pr-8">
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
                  isProtected ? "bg-stone-900 text-amber-300 ring-stone-900" : "bg-brand-light text-brand ring-brand-soft",
                )}
              >
                {isProtected ? <Crown className="size-5" aria-hidden="true" /> : <ShieldCheck className="size-5" aria-hidden="true" />}
              </span>
              <div className="min-w-0 flex-1">
                <SheetTitle className="truncate text-lg font-semibold tracking-tight">{role.name}</SheetTitle>
                <SheetDescription className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" aria-hidden="true" />
                    {role.users_count === undefined ? "—" : `${numberFormatter.format(role.users_count)} user memakai role ini`}
                  </span>
                </SheetDescription>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {grantedCount === null ? (
                  "Semua akses"
                ) : (
                  <>
                    <span className="font-semibold text-foreground tabular-nums">{numberFormatter.format(grantedCount)}</span>
                    {totalCount !== null && <> dari {numberFormatter.format(totalCount)}</>} izin diberikan
                  </>
                )}
              </p>
              {hasRoleActions && (
                <div className="flex gap-1">
                  {canUpdate && !isProtected && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Ubah nama role ${role.name}`}
                          onClick={() => onRename(role)}
                          disabled={isSaving}
                          className="size-9 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Ubah nama</TooltipContent>
                    </Tooltip>
                  )}
                  {canDelete && !isProtected && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Hapus role ${role.name}`}
                          onClick={() => onDelete(role)}
                          disabled={isSaving}
                          className="size-9 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Hapus role</TooltipContent>
                    </Tooltip>
                  )}
                </div>
              )}
            </div>

            {groups.length > 0 && !isProtected && (
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="Cari modul atau izin…"
                  aria-label="Cari modul atau izin"
                  className="h-9 rounded-lg pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
                />
                {filter !== "" && (
                  <button
                    type="button"
                    onClick={() => setFilter("")}
                    aria-label="Hapus pencarian"
                    className="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <X className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </SheetHeader>

          {/* Body */}
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5 sm:px-6">
            <SheetNotice isProtected={isProtected} canUpdate={canUpdate} catalog={catalog} />

            {!isProtected && catalog.status === "loading" && <PermissionSkeleton />}

            {!isProtected && catalog.status !== "loading" && (
              <>
                {groups.length === 0 ? (
                  <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                    Role ini belum memiliki hak akses.
                  </p>
                ) : visibleGroups.length === 0 ? (
                  <p className="flex flex-col items-center gap-2 rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
                    <SearchX className="size-5 text-stone-400" aria-hidden="true" />
                    Tidak ada modul atau izin yang cocok dengan “{filter.trim()}”.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {visibleGroups.map((group) => (
                      <PermissionModule
                        key={group.module}
                        group={group}
                        draft={draft}
                        saved={saved}
                        isEditable={isEditable && !isSaving}
                        onToggle={toggle}
                      />
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          {isEditable && (
            <div className="border-t border-border bg-card px-5 py-4 sm:px-6">
              {saveError && (
                <p
                  role="alert"
                  className="mb-3 flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 animate-in fade-in-0 slide-in-from-bottom-1 duration-200"
                >
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {saveError}
                </p>
              )}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
                  {hasChanges ? (
                    <>
                      <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
                      <span>
                        {numberFormatter.format(changeCount)} perubahan
                        <span className="text-xs">
                          {" "}
                          ({added.length > 0 && `+${added.length}`}
                          {added.length > 0 && removed.length > 0 && " / "}
                          {removed.length > 0 && `−${removed.length}`})
                        </span>
                      </span>
                    </>
                  ) : (
                    "Belum ada perubahan."
                  )}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setDraft(new Set(saved))
                      setSaveError(null)
                    }}
                    disabled={!hasChanges || isSaving}
                    className="h-10 flex-1 gap-2 rounded-xl px-4 sm:flex-none"
                  >
                    <Undo2 className="size-4" aria-hidden="true" />
                    Reset
                  </Button>
                  <Button
                    onClick={() => void handleSave()}
                    disabled={!hasChanges || isSaving}
                    className="h-10 flex-1 gap-2 rounded-xl px-4 font-semibold shadow-brand disabled:shadow-none sm:flex-none"
                  >
                    {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                    {isSaving ? "Menyimpan…" : "Simpan hak akses"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={isDiscardPromptOpen} onOpenChange={setIsDiscardPromptOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buang perubahan hak akses?</AlertDialogTitle>
            <AlertDialogDescription>
              Ada {numberFormatter.format(changeCount)} perubahan pada role {role.name} yang belum disimpan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" autoFocus onClick={() => setIsDiscardPromptOpen(false)} className="h-10 rounded-xl px-4">
              Lanjut mengedit
            </Button>
            <Button
              onClick={() => {
                setIsDiscardPromptOpen(false)
                setDraft(new Set(saved))
                onOpenChange(false)
              }}
              className="h-10 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800"
            >
              Buang perubahan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

/** Keeps modules whose label matches, or only the matching actions of other modules. */
function filterGroups(groups: PermissionGroup[], filter: string): PermissionGroup[] {
  const term = filter.trim().toLocaleLowerCase("id-ID")

  if (term === "") {
    return groups
  }

  return groups.flatMap((group) => {
    if (group.label.toLocaleLowerCase("id-ID").includes(term) || group.module.includes(term)) {
      return [group]
    }

    const actions = group.actions.filter(
      (action) => action.label.toLocaleLowerCase("id-ID").includes(term) || action.name.includes(term),
    )

    return actions.length > 0 ? [{ ...group, actions }] : []
  })
}

interface PermissionModuleProps {
  group: PermissionGroup
  draft: Set<string>
  saved: Set<string>
  isEditable: boolean
  onToggle: (names: string[], isChecked: boolean) => void
}

/** One module: a select-all checkbox (with a partial state) and one checkbox per action. */
function PermissionModule({ group, draft, saved, isEditable, onToggle }: PermissionModuleProps) {
  const names = group.actions.map((action) => action.name)
  const grantedCount = names.filter((name) => draft.has(name)).length
  const moduleState = grantedCount === 0 ? false : grantedCount === names.length ? true : "indeterminate"
  const moduleId = `permission-module-${group.module}`

  return (
    <li
      className={cn(
        "overflow-hidden rounded-xl border transition-colors duration-200",
        grantedCount > 0 ? "border-brand/30" : "border-border",
      )}
    >
      <div className={cn("flex items-center gap-3 px-4 py-3 transition-colors duration-200", grantedCount > 0 ? "bg-brand-light/50" : "bg-stone-50")}>
        {isEditable && (
          <Checkbox
            id={moduleId}
            checked={moduleState}
            onCheckedChange={() => onToggle(names, moduleState !== true)}
            aria-label={`Pilih semua izin ${group.label}`}
          />
        )}
        <label htmlFor={isEditable ? moduleId : undefined} className={cn("flex-1 text-sm font-semibold text-foreground", isEditable && "cursor-pointer")}>
          {group.label}
        </label>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {grantedCount}/{names.length}
        </span>
      </div>

      <ul className="grid grid-cols-1 gap-x-4 gap-y-1 px-4 py-3 sm:grid-cols-2">
        {group.actions.map((action) => {
          const isChecked = draft.has(action.name)
          const isChanged = isChecked !== saved.has(action.name)

          return (
            <li key={action.name}>
              <label
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors",
                  isEditable ? "cursor-pointer hover:bg-stone-50" : "",
                  isChanged && "bg-brand-light/60 hover:bg-brand-light/80",
                )}
              >
                {isEditable ? (
                  <Checkbox checked={isChecked} onCheckedChange={(checked) => onToggle([action.name], checked === true)} />
                ) : (
                  <span
                    aria-hidden="true"
                    className={cn("size-2 shrink-0 rounded-full", isChecked ? "bg-brand" : "bg-stone-200")}
                  />
                )}
                <span className="min-w-0 flex-1">
                  <span className={cn("block text-sm", isChecked ? "text-foreground" : "text-muted-foreground")}>
                    {action.label}
                    {!isEditable && <span className="sr-only">{isChecked ? " (diberikan)" : " (tidak diberikan)"}</span>}
                  </span>
                  <span className="block truncate font-mono text-[11px] text-muted-foreground/80">{action.name}</span>
                </span>
                {isChanged && (
                  <span className="shrink-0 text-[11px] font-medium text-brand-dark animate-in fade-in-0 duration-150">
                    {isChecked ? "Baru" : "Dicabut"}
                  </span>
                )}
              </label>
            </li>
          )
        })}
      </ul>
    </li>
  )
}

function SheetNotice({ isProtected, canUpdate, catalog }: { isProtected: boolean; canUpdate: boolean; catalog: PermissionCatalog }) {
  if (isProtected) {
    return (
      <p className="flex gap-3 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-700">
        <Crown className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
        Super Admin adalah role sistem yang selalu memiliki semua akses, karena melewati setiap pemeriksaan izin. Hak aksesnya
        tidak perlu diatur.
      </p>
    )
  }

  if (catalog.status === "error") {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
        <span className="flex-1">Daftar izin gagal dimuat. Hanya izin milik role ini yang ditampilkan.</span>
        <button
          type="button"
          onClick={catalog.retry}
          className="inline-flex items-center gap-1 rounded font-medium text-red-900 underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Coba lagi
        </button>
      </p>
    )
  }

  if (catalog.status === "forbidden" && canUpdate) {
    return (
      <p className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Untuk mengubah hak akses, akun Anda juga memerlukan izin melihat daftar permission. Saat ini hanya izin milik role ini
        yang ditampilkan.
      </p>
    )
  }

  if (!canUpdate) {
    return (
      <p className="flex gap-3 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
        <Eye className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Anda hanya dapat melihat hak akses role ini.
      </p>
    )
  }

  return null
}

function PermissionSkeleton() {
  return (
    <div className="space-y-3" aria-label="Memuat daftar izin">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className="space-y-3 rounded-xl border border-border p-4">
          <Skeleton className="h-4 w-28 rounded" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-8 rounded-lg" />
            <Skeleton className="h-8 rounded-lg" />
            <Skeleton className="h-8 rounded-lg" />
            <Skeleton className="h-8 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  )
}

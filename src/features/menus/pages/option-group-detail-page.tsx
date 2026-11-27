import { useCallback, useState } from "react"
import { CircleAlert, CirclePlus, ListX, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteMenuRecordDialog } from "@/features/menus/components/delete-menu-record-dialog"
import { MenuOptionFormDialog } from "@/features/menus/components/menu-option-form-dialog"
import { CodePill, IconAction, TypeBadge } from "@/features/menus/components/menu-list-ui"
import { OptionGroupFormDialog } from "@/features/menus/components/option-group-form-dialog"
import { describeSelectionRule, optionGroupTypeDefinition } from "@/features/menus/config/menu-types"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { useRowHighlight } from "@/hooks/use-list-url-state"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuOptionGroupService, menuOptionService } from "@/services/menu.service"
import type { MenuOption } from "@/types/menu"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

interface OptionDialogState {
  open: boolean
  option: MenuOption | null
  session: number
}

/** One add-on / condiment group: its rules and the choices inside it. */
export default function OptionGroupDetailPage() {
  const { groupId } = useParams()
  const id = Number(groupId)
  const navigate = useNavigate()
  const listHref = useListReturnHref("/menu-option-groups")
  const { can } = useAuth()
  const canUpdateGroup = can("menu_option_groups.update")
  const canDeleteGroup = can("menu_option_groups.delete")
  const canCreateOption = can("menu_options.create")
  const canUpdateOption = can("menu_options.update")
  const canDeleteOption = can("menu_options.delete")

  const load = useCallback((signal: AbortSignal) => menuOptionGroupService.get(id, signal), [id])
  const { status, data: group, error, reload } = useApiResource(load)
  const refresh = () => void reload().catch(() => undefined)

  const [groupDialog, setGroupDialog] = useState({ open: false, session: 0 })
  const [deleteGroupDialog, setDeleteGroupDialog] = useState({ open: false, session: 0 })
  const [optionDialog, setOptionDialog] = useState<OptionDialogState>({ open: false, option: null, session: 0 })
  const [deleteOptionDialog, setDeleteOptionDialog] = useState<OptionDialogState>({ open: false, option: null, session: 0 })
  const [highlightedId, setHighlightedId] = useRowHighlight()

  if (status === "loading" && !group) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat grup">
        <Skeleton className="h-16 w-72 max-w-full rounded-xl" />
        <Skeleton className="h-32 rounded-2xl" />
        <Skeleton className="h-72 rounded-2xl" />
      </div>
    )
  }

  if (status === "error" || !group) {
    const isNotFound = error?.status === 404

    return (
      <div className="rounded-2xl border border-border bg-card">
        <EmptyState
          icon={isNotFound ? ListX : CircleAlert}
          title={isNotFound ? "Grup tidak ditemukan" : "Grup tidak dapat dimuat"}
          description={isNotFound ? "Grup ini tidak ada atau sudah dihapus." : error?.message}
          action={
            isNotFound ? (
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke daftar grup</Link>
              </Button>
            ) : (
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={refresh}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            )
          }
          className="py-20"
        />
      </div>
    )
  }

  const typeDefinition = optionGroupTypeDefinition(group.type)
  const options = group.options ?? []
  const nextSortOrder = options.reduce((max, option) => Math.max(max, option.sort_order), -1) + 1
  const activeOptions = options.filter((option) => option.is_active).length
  const hasOptionActions = canUpdateOption || canDeleteOption
  const ruleWarning =
    group.is_required && activeOptions < group.min_select
      ? `Grup ini wajib memilih minimal ${group.min_select}, tetapi baru ada ${activeOptions} pilihan aktif. Tambahkan atau aktifkan pilihan.`
      : null

  const addOptionButton = canCreateOption && (
    <Button onClick={() => setOptionDialog((current) => ({ open: true, option: null, session: current.session + 1 }))} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah pilihan
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Master Menu" title={group.name} description={group.description ?? "Pilihan di dalam grup ini akan ditawarkan pada setiap menu yang memasang grup ini."} actions={<BackToListButton href={listHref} />} />

      <section aria-label="Informasi grup" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft lg:flex-row lg:items-center lg:justify-between">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted-foreground">Jenis</dt>
            <dd className="mt-1">
              <TypeBadge icon={typeDefinition.icon} label={group.type_label || typeDefinition.label} className={typeDefinition.badgeClassName} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Aturan</dt>
            <dd className="mt-1 font-medium text-foreground">{describeSelectionRule(group)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Kode</dt>
            <dd className="mt-1">
              <CodePill value={group.code} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Dipakai di</dt>
            <dd className="mt-1 flex items-center gap-2 font-medium text-foreground">
              {group.menus_count ?? 0} menu <ActiveStatusBadge status={group.is_active ? "active" : "inactive"} />
            </dd>
          </div>
        </dl>
        {(canUpdateGroup || canDeleteGroup) && (
          <div className="flex shrink-0 gap-2">
            {canUpdateGroup && (
              <Button variant="outline" onClick={() => setGroupDialog((current) => ({ open: true, session: current.session + 1 }))} className="h-10 gap-2 rounded-xl px-4">
                <Pencil className="size-4" aria-hidden="true" />
                Edit grup
              </Button>
            )}
            {canDeleteGroup && (
              <Button
                variant="outline"
                onClick={() => setDeleteGroupDialog((current) => ({ open: true, session: current.session + 1 }))}
                className="h-10 gap-2 rounded-xl px-4 text-red-600 hover:bg-red-50 hover:text-red-700"
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Hapus
              </Button>
            )}
          </div>
        )}
      </section>

      {ruleWarning && (
        <p role="status" className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {ruleWarning}
        </p>
      )}

      <section aria-label="Daftar pilihan" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-foreground">Pilihan</h2>
            <p className="text-sm text-muted-foreground">
              {options.length} pilihan · {activeOptions} aktif
            </p>
          </div>
          {addOptionButton}
        </div>

        {options.length === 0 ? (
          <EmptyState
            icon={CirclePlus}
            title="Belum ada pilihan"
            description={canCreateOption ? "Tambahkan pilihan pertama, misalnya Telur, Keju, atau Sambal Matah." : "Grup ini belum memiliki pilihan."}
            action={addOptionButton || undefined}
            className="py-14"
          />
        ) : (
          <>
            <Table className="hidden md:table">
              <TableHeader>
                <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                  <TableHead className={cn(headClassName, "pl-5")}>Pilihan</TableHead>
                  <TableHead className={cn(headClassName, "w-36")}>Kode</TableHead>
                  <TableHead className={cn(headClassName, "w-40 text-right")}>Harga tambahan</TableHead>
                  <TableHead className={cn(headClassName, "w-24 text-right")}>Urutan</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  {hasOptionActions && (
                    <TableHead className={cn(headClassName, "w-28 pr-5")}>
                      <span className="sr-only">Aksi</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {options.map((option) => (
                  <TableRow key={option.id} className={cn(option.id === highlightedId && "animate-row-highlight")}>
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <p className="truncate font-medium text-foreground">{option.name}</p>
                      {option.description && <p className="truncate text-xs text-muted-foreground">{option.description}</p>}
                    </TableCell>
                    <TableCell className="py-3">
                      <CodePill value={option.code} />
                    </TableCell>
                    <TableCell className="py-3 text-right">
                      <AdditionalPrice value={option.additional_price} />
                    </TableCell>
                    <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{option.sort_order}</TableCell>
                    <TableCell className="py-3">
                      <ActiveStatusBadge status={option.is_active ? "active" : "inactive"} />
                    </TableCell>
                    {hasOptionActions && (
                      <TableCell className="py-3 pr-5">
                        <OptionActions
                          option={option}
                          canUpdate={canUpdateOption}
                          canDelete={canDeleteOption}
                          onEdit={() => setOptionDialog((current) => ({ open: true, option, session: current.session + 1 }))}
                          onDelete={() => setDeleteOptionDialog((current) => ({ open: true, option, session: current.session + 1 }))}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <ul className="divide-y divide-border md:hidden">
              {options.map((option) => (
                <li key={option.id} className={cn("flex items-center gap-3 px-4 py-3.5", option.id === highlightedId && "animate-row-highlight")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{option.name}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs">
                      <AdditionalPrice value={option.additional_price} />
                      {!option.is_active && <span className="text-amber-700">· nonaktif</span>}
                    </p>
                  </div>
                  {hasOptionActions && (
                    <OptionActions
                      option={option}
                      canUpdate={canUpdateOption}
                      canDelete={canDeleteOption}
                      onEdit={() => setOptionDialog((current) => ({ open: true, option, session: current.session + 1 }))}
                      onDelete={() => setDeleteOptionDialog((current) => ({ open: true, option, session: current.session + 1 }))}
                    />
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <OptionGroupFormDialog
        key={`group-${groupDialog.session}`}
        open={groupDialog.open}
        onOpenChange={(open) => setGroupDialog((current) => ({ ...current, open }))}
        group={group}
        onSaved={() => {
          setGroupDialog((current) => ({ ...current, open: false }))
          refresh()
        }}
        onMissing={refresh}
      />

      <DeleteMenuRecordDialog
        key={`delete-group-${deleteGroupDialog.session}`}
        open={deleteGroupDialog.open}
        onOpenChange={(open) => setDeleteGroupDialog((current) => ({ ...current, open }))}
        record={group}
        entity="grup"
        usageNoun="menu"
        inUseHint="Lepaskan grup ini dari menu-menu tersebut, atau nonaktifkan agar tidak bisa dipasang lagi."
        deleteNote="Semua pilihan di dalamnya ikut terhapus."
        canDeactivate={canUpdateGroup}
        remove={(record) => menuOptionGroupService.remove(record.id)}
        deactivate={(record) => menuOptionGroupService.update(record.id, { is_active: false })}
        onDeleted={() => navigate(listHref)}
        onDeactivated={() => {
          setDeleteGroupDialog((current) => ({ ...current, open: false }))
          refresh()
        }}
        onMissing={() => navigate(listHref)}
      />

      <MenuOptionFormDialog
        key={`option-${optionDialog.session}`}
        open={optionDialog.open}
        onOpenChange={(open) => setOptionDialog((current) => ({ ...current, open }))}
        group={group}
        option={optionDialog.option}
        nextSortOrder={nextSortOrder}
        onSaved={(saved) => {
          setOptionDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          refresh()
        }}
        onMissing={refresh}
      />

      <DeleteMenuRecordDialog
        key={`delete-option-${deleteOptionDialog.session}`}
        open={deleteOptionDialog.open}
        onOpenChange={(open) => setDeleteOptionDialog((current) => ({ ...current, open }))}
        record={deleteOptionDialog.option}
        entity="pilihan"
        usageNoun={null}
        inUseHint="Pilihan ini sudah tercatat di pesanan. Nonaktifkan agar tidak ditawarkan lagi."
        canDeactivate={canUpdateOption}
        remove={(option) => menuOptionService.remove(group.id, option.id)}
        deactivate={(option) => menuOptionService.update(group.id, option.id, { is_active: false })}
        onDeleted={() => {
          setDeleteOptionDialog((current) => ({ ...current, open: false }))
          refresh()
        }}
        onDeactivated={(updated) => {
          setDeleteOptionDialog((current) => ({ ...current, open: false }))
          setHighlightedId(updated.id)
          refresh()
        }}
        onMissing={refresh}
      />
    </div>
  )
}

function AdditionalPrice({ value }: { value: number }) {
  return value > 0 ? (
    <span className="font-semibold text-foreground tabular-nums">+{formatRupiah(value)}</span>
  ) : (
    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 ring-inset">Gratis</span>
  )
}

interface OptionActionsProps {
  option: MenuOption
  canUpdate: boolean
  canDelete: boolean
  onEdit: () => void
  onDelete: () => void
}

function OptionActions({ option, canUpdate, canDelete, onEdit, onDelete }: OptionActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      {canUpdate && <IconAction icon={Pencil} label={`Edit pilihan ${option.name}`} tooltip="Edit" onClick={onEdit} />}
      {canDelete && <IconAction icon={Trash2} label={`Hapus pilihan ${option.name}`} tooltip="Hapus" tone="danger" onClick={onDelete} />}
    </div>
  )
}

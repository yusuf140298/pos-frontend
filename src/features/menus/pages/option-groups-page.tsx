import { useId, useState } from "react"
import { ChevronRight, ListPlus, Pencil, Plus, Trash2 } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteMenuRecordDialog } from "@/features/menus/components/delete-menu-record-dialog"
import { CodePill, IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect, TypeBadge } from "@/features/menus/components/menu-list-ui"
import { OptionGroupFormDialog } from "@/features/menus/components/option-group-form-dialog"
import { describeSelectionRule, isOptionGroupType, optionGroupTypeDefinition, optionGroupTypes, readActiveFilter, statusSegments } from "@/features/menus/config/menu-types"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { menuOptionGroupService } from "@/services/menu.service"
import type { MenuOptionGroup, MenuOptionGroupListParams } from "@/types/menu"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

const typeSegments = [{ value: null, label: "Semua jenis" }, ...optionGroupTypes.map((type) => ({ value: type.value, label: type.label }))]

const sortOptions = {
  display: { label: "Urutan tampil", sort_by: "sort_order", sort_direction: "asc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  options_desc: { label: "Pilihan terbanyak", sort_by: "options_count", sort_direction: "desc" },
  newest: { label: "Terbaru ditambahkan", sort_by: "created_at", sort_direction: "desc" },
} as const

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "display"

interface DialogState {
  open: boolean
  group: MenuOptionGroup | null
  session: number
}

/** Add-on (menu tambahan) and condiment (menu pendukung) groups with their selection rules. */
export default function OptionGroupsPage() {
  const { can } = useAuth()
  const canCreate = can("menu_option_groups.create")
  const canUpdate = can("menu_option_groups.update")
  const canDelete = can("menu_option_groups.delete")
  const sortId = useId()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const activeParameter = searchParams.get("active")
  const typeParameter = searchParams.get("type")
  const type = isOptionGroupType(typeParameter) ? typeParameter : null
  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT

  const params: MenuOptionGroupListParams = {
    search,
    type,
    is_active: readActiveFilter(activeParameter),
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(menuOptionGroupService.list, params)
  const [formDialog, setFormDialog] = useState<DialogState>({ open: false, group: null, session: 0 })
  const [deleteDialog, setDeleteDialog] = useState<DialogState>({ open: false, group: null, session: 0 })
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || params.is_active !== null || type !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, active: null, type: null })
  }

  const openCreate = () => setFormDialog((current) => ({ open: true, group: null, session: current.session + 1 }))
  const openEdit = (group: MenuOptionGroup) => setFormDialog((current) => ({ open: true, group, session: current.session + 1 }))
  const openDelete = (group: MenuOptionGroup) => setDeleteDialog((current) => ({ open: true, group, session: current.session + 1 }))

  const createButton = canCreate && (
    <Button onClick={openCreate} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah grup
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Menu"
        title="Menu Tambahan & Pendukung"
        description="Atur grup ekstra (topping, porsi) dan pelengkap (sambal, saus) beserta aturan pilihannya, lalu pasang ke menu."
        actions={createButton}
      />

      <section aria-label="Daftar grup tambahan dan pendukung" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nama atau kode grup…" label="Cari grup berdasarkan nama atau kode" />
            <SegmentFilter label="Filter jenis" options={typeSegments} value={type} onChange={(value) => updateParams({ type: value })} />
          </div>
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <ResultSummary total={meta?.total} noun="grup" hasFilters={hasFilters} onReset={resetFilters} />
            <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center">
              <SegmentFilter label="Filter status" options={statusSegments} value={activeParameter === "1" || activeParameter === "0" ? activeParameter : null} onChange={(value) => updateParams({ active: value })} />
              <div className="@xl/toolbar:w-64">
                <ToolbarSelect id={sortId} label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
                  {Object.entries(sortOptions).map(([key, option]) => (
                    <SelectItem key={key} value={key}>
                      {option.label}
                    </SelectItem>
                  ))}
                </ToolbarSelect>
              </div>
            </div>
          </div>
        </div>

        <ListBody
          status={status}
          error={error}
          isFetching={isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="grup"
          emptyIcon={ListPlus}
          emptyDescription={canCreate ? "Buat grup pertama, misalnya Topping (menu tambahan) atau Sambal (menu pendukung)." : "Belum ada grup yang terdaftar."}
          emptyAction={createButton || undefined}
          onRetry={reload}
          onResetFilters={resetFilters}
        >
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                <TableHead className={cn(headClassName, "pl-5")}>Grup</TableHead>
                <TableHead className={cn(headClassName, "w-40")}>Jenis</TableHead>
                <TableHead className={cn(headClassName, "w-40")}>Aturan</TableHead>
                <TableHead className={cn(headClassName, "w-24 text-right")}>Pilihan</TableHead>
                <TableHead className={cn(headClassName, "hidden w-24 text-right lg:table-cell")}>Menu</TableHead>
                <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                <TableHead className={cn(headClassName, "w-36 pr-5")}>
                  <span className="sr-only">Aksi</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((group) => {
                const typeDefinition = optionGroupTypeDefinition(group.type)

                return (
                  <TableRow key={group.id} className={cn(group.id === highlightedId && "animate-row-highlight")}>
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <Link to={`/menu-option-groups/${group.id}`} className="block truncate font-medium text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                        {group.name}
                      </Link>
                      <div className="mt-0.5 flex min-w-0 items-center gap-2">
                        <CodePill value={group.code} />
                        {group.description && <span className="truncate text-xs text-muted-foreground">{group.description}</span>}
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <TypeBadge icon={typeDefinition.icon} label={group.type_label || typeDefinition.label} className={typeDefinition.badgeClassName} />
                    </TableCell>
                    <TableCell className="py-3 text-sm text-foreground">{describeSelectionRule(group)}</TableCell>
                    <TableCell className="py-3 text-right font-medium tabular-nums">{group.options_count ?? 0}</TableCell>
                    <TableCell className="hidden py-3 text-right text-muted-foreground tabular-nums lg:table-cell">{group.menus_count ?? 0}</TableCell>
                    <TableCell className="py-3">
                      <ActiveStatusBadge status={group.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="py-3 pr-5">
                      <RowActions group={group} canUpdate={canUpdate} canDelete={canDelete} onEdit={openEdit} onDelete={openDelete} />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>

          <ul className="divide-y divide-border md:hidden">
            {items.map((group) => {
              const typeDefinition = optionGroupTypeDefinition(group.type)

              return (
                <li key={group.id} className={cn("flex flex-col gap-2.5 px-4 py-3.5", group.id === highlightedId && "animate-row-highlight")}>
                  <div className="flex items-start justify-between gap-3">
                    <Link to={`/menu-option-groups/${group.id}`} className="min-w-0 font-medium text-foreground underline-offset-4 hover:underline">
                      {group.name}
                    </Link>
                    <ActiveStatusBadge status={group.is_active ? "active" : "inactive"} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <TypeBadge icon={typeDefinition.icon} label={typeDefinition.label} className={typeDefinition.badgeClassName} />
                    <span>{describeSelectionRule(group)}</span>
                    <span>· {group.options_count ?? 0} pilihan</span>
                  </div>
                  <RowActions group={group} canUpdate={canUpdate} canDelete={canDelete} onEdit={openEdit} onDelete={openDelete} />
                </li>
              )
            })}
          </ul>
        </ListBody>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="grup"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <OptionGroupFormDialog
        key={`form-${formDialog.session}`}
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        group={formDialog.group}
        defaultType={type ?? undefined}
        onSaved={(saved) => {
          setFormDialog((current) => ({ ...current, open: false }))
          setHighlightedId(saved.id)
          reload()
        }}
        onMissing={reload}
      />

      <DeleteMenuRecordDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        record={deleteDialog.group}
        entity="grup"
        usageNoun="menu"
        inUseHint="Lepaskan grup ini dari menu-menu tersebut, atau nonaktifkan agar tidak bisa dipasang lagi."
        deleteNote="Semua pilihan di dalamnya ikut terhapus."
        canDeactivate={canUpdate}
        remove={(group) => menuOptionGroupService.remove(group.id)}
        deactivate={(group) => menuOptionGroupService.update(group.id, { is_active: false })}
        onDeleted={() => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          reload()
        }}
        onDeactivated={(updated) => {
          setDeleteDialog((current) => ({ ...current, open: false }))
          setHighlightedId(updated.id)
          reload()
        }}
        onMissing={reload}
      />
    </div>
  )
}

interface RowActionsProps {
  group: MenuOptionGroup
  canUpdate: boolean
  canDelete: boolean
  onEdit: (group: MenuOptionGroup) => void
  onDelete: (group: MenuOptionGroup) => void
}

function RowActions({ group, canUpdate, canDelete, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      <IconAction
        icon={ChevronRight}
        label={`Kelola pilihan ${group.name}`}
        tooltip="Kelola pilihan"
        asChild={
          <Link to={`/menu-option-groups/${group.id}`} aria-label={`Kelola pilihan ${group.name}`}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        }
      />
      {canUpdate && <IconAction icon={Pencil} label={`Edit grup ${group.name}`} tooltip="Edit" onClick={() => onEdit(group)} />}
      {canDelete && <IconAction icon={Trash2} label={`Hapus grup ${group.name}`} tooltip="Hapus" tone="danger" onClick={() => onDelete(group)} />}
    </div>
  )
}

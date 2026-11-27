import { useId, useState } from "react"
import { LayoutList, Pencil, Plus, Trash2 } from "lucide-react"
import { Link } from "react-router-dom"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteMenuRecordDialog } from "@/features/menus/components/delete-menu-record-dialog"
import { MenuCategoryFormDialog } from "@/features/menus/components/menu-category-form-dialog"
import { CodePill, IconAction, ListBody, MenuThumbnail, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { readActiveFilter, statusSegments } from "@/features/menus/config/menu-types"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { menuCategoryService } from "@/services/menu.service"
import type { MenuCategory, MenuListParams } from "@/types/menu"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"
const numberFormatter = new Intl.NumberFormat("id-ID")

const sortOptions = {
  display: { label: "Urutan tampil", sort_by: "sort_order", sort_direction: "asc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  menus_desc: { label: "Menu terbanyak", sort_by: "menus_count", sort_direction: "desc" },
  newest: { label: "Terbaru ditambahkan", sort_by: "created_at", sort_direction: "desc" },
} as const

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "display"

interface DialogState {
  open: boolean
  category: MenuCategory | null
  session: number
}

/** Menu categories: search, status filter, sort, and create / edit / delete dialogs. */
export default function MenuCategoriesPage() {
  const { can } = useAuth()
  const canCreate = can("menu_categories.create")
  const canUpdate = can("menu_categories.update")
  const canDelete = can("menu_categories.delete")
  const canViewMenus = can("menus.view")
  const sortId = useId()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const activeParameter = searchParams.get("active")
  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT

  const params: MenuListParams = {
    search,
    is_active: readActiveFilter(activeParameter),
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(menuCategoryService.list, params)
  const [formDialog, setFormDialog] = useState<DialogState>({ open: false, category: null, session: 0 })
  const [deleteDialog, setDeleteDialog] = useState<DialogState>({ open: false, category: null, session: 0 })
  const [highlightedId, setHighlightedId] = useRowHighlight()

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || params.is_active !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, active: null })
  }

  const openCreate = () => setFormDialog((current) => ({ open: true, category: null, session: current.session + 1 }))
  const openEdit = (category: MenuCategory) => setFormDialog((current) => ({ open: true, category, session: current.session + 1 }))
  const openDelete = (category: MenuCategory) => setDeleteDialog((current) => ({ open: true, category, session: current.session + 1 }))

  const createButton = canCreate && (
    <Button onClick={openCreate} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah kategori
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta
  const hasActions = canUpdate || canDelete

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Master Menu" title="Kategori Menu" description="Kelompokkan menu yang dijual agar mudah ditemukan di layar kasir." actions={createButton} />

      <section aria-label="Daftar kategori menu" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nama atau kode…" label="Cari kategori menu berdasarkan nama atau kode" />
            <SegmentFilter label="Filter status" options={statusSegments} value={activeParameter === "1" || activeParameter === "0" ? activeParameter : null} onChange={(value) => updateParams({ active: value })} />
          </div>
          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between">
            <ResultSummary total={meta?.total} noun="kategori" hasFilters={hasFilters} onReset={resetFilters} />
            <div className="@xl/toolbar:w-72">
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

        <ListBody
          status={status}
          error={error}
          isFetching={isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="kategori menu"
          emptyIcon={LayoutList}
          emptyDescription={canCreate ? "Tambahkan kategori pertama, misalnya Makanan Utama, Minuman, atau Camilan." : "Belum ada kategori menu yang terdaftar."}
          emptyAction={createButton || undefined}
          onRetry={reload}
          onResetFilters={resetFilters}
        >
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                <TableHead className={cn(headClassName, "pl-5")}>Kategori</TableHead>
                <TableHead className={cn(headClassName, "w-36")}>Kode</TableHead>
                <TableHead className={cn(headClassName, "w-28 text-right")}>Menu</TableHead>
                <TableHead className={cn(headClassName, "w-24 text-right")}>Urutan</TableHead>
                <TableHead className={cn(headClassName, "w-32")}>Status</TableHead>
                {hasActions && (
                  <TableHead className={cn(headClassName, "w-28 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((category) => (
                <TableRow key={category.id} className={cn(category.id === highlightedId && "animate-row-highlight")}>
                  <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                    <div className="flex min-w-0 items-center gap-3">
                      <MenuThumbnail src={category.image_url} icon={LayoutList} />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{category.name}</p>
                        <p className="truncate text-xs text-muted-foreground" title={category.description ?? undefined}>
                          {category.description || <span className="italic">Tanpa deskripsi</span>}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <CodePill value={category.code} />
                  </TableCell>
                  <TableCell className="py-3 text-right tabular-nums">
                    {canViewMenus && (category.menus_count ?? 0) > 0 ? (
                      <Link to={`/menus?category=${category.id}`} className="font-medium text-brand-dark underline-offset-4 hover:underline">
                        {numberFormatter.format(category.menus_count ?? 0)}
                      </Link>
                    ) : (
                      <span className="text-foreground">{numberFormatter.format(category.menus_count ?? 0)}</span>
                    )}
                  </TableCell>
                  <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{category.sort_order}</TableCell>
                  <TableCell className="py-3">
                    <ActiveStatusBadge status={category.is_active ? "active" : "inactive"} />
                  </TableCell>
                  {hasActions && (
                    <TableCell className="py-3 pr-5">
                      <RowActions category={category} canUpdate={canUpdate} canDelete={canDelete} onEdit={openEdit} onDelete={openDelete} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <ul className="divide-y divide-border md:hidden">
            {items.map((category) => (
              <li key={category.id} className={cn("flex items-center gap-3 px-4 py-3.5", category.id === highlightedId && "animate-row-highlight")}>
                <MenuThumbnail src={category.image_url} icon={LayoutList} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-foreground">{category.name}</p>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <CodePill value={category.code} />
                    {numberFormatter.format(category.menus_count ?? 0)} menu
                    {!category.is_active && <span className="text-amber-700">· nonaktif</span>}
                  </p>
                </div>
                {hasActions && <RowActions category={category} canUpdate={canUpdate} canDelete={canDelete} onEdit={openEdit} onDelete={openDelete} />}
              </li>
            ))}
          </ul>
        </ListBody>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="kategori"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <MenuCategoryFormDialog
        key={`form-${formDialog.session}`}
        open={formDialog.open}
        onOpenChange={(open) => setFormDialog((current) => ({ ...current, open }))}
        category={formDialog.category}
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
        record={deleteDialog.category}
        entity="kategori menu"
        usageNoun="menu"
        inUseHint="Pindahkan menunya ke kategori lain, atau nonaktifkan kategori agar tidak bisa dipilih lagi."
        canDeactivate={canUpdate}
        remove={(category) => menuCategoryService.remove(category.id)}
        deactivate={(category) => menuCategoryService.update(category.id, { is_active: false })}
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
  category: MenuCategory
  canUpdate: boolean
  canDelete: boolean
  onEdit: (category: MenuCategory) => void
  onDelete: (category: MenuCategory) => void
}

function RowActions({ category, canUpdate, canDelete, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      {canUpdate && <IconAction icon={Pencil} label={`Edit kategori ${category.name}`} tooltip="Edit" onClick={() => onEdit(category)} />}
      {canDelete && <IconAction icon={Trash2} label={`Hapus kategori ${category.name}`} tooltip="Hapus" tone="danger" onClick={() => onDelete(category)} />}
    </div>
  )
}

import { useId, useState } from "react"
import { Pencil, Plus, Trash2, UtensilsCrossed } from "lucide-react"
import { Link, useLocation } from "react-router-dom"
import { toast } from "sonner"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { DeleteMenuRecordDialog } from "@/features/menus/components/delete-menu-record-dialog"
import { CodePill, IconAction, ListBody, MenuThumbnail, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect, TypeBadge } from "@/features/menus/components/menu-list-ui"
import { isMenuType, menuTypeDefinition, menuTypes, readActiveFilter, statusSegments } from "@/features/menus/config/menu-types"
import { useMenuCategoryOptions } from "@/features/menus/hooks/use-menu-options"
import { describeMenuError } from "@/features/menus/lib/menu-errors"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuService } from "@/services/menu.service"
import type { Menu, MenuIndexParams } from "@/types/menu"

const ALL_VALUE = "all"
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"

const typeSegments = [{ value: null, label: "Semua" }, ...menuTypes.map((type) => ({ value: type.value, label: type.label }))]

const sortOptions = {
  display: { label: "Urutan tampil", sort_by: "sort_order", sort_direction: "asc" },
  name_asc: { label: "Nama A–Z", sort_by: "name", sort_direction: "asc" },
  price_asc: { label: "Harga termurah", sort_by: "price", sort_direction: "asc" },
  price_desc: { label: "Harga termahal", sort_by: "price", sort_direction: "desc" },
  code_asc: { label: "Kode menu", sort_by: "code", sort_direction: "asc" },
  newest: { label: "Terbaru ditambahkan", sort_by: "created_at", sort_direction: "desc" },
} as const

type SortKey = keyof typeof sortOptions
const DEFAULT_SORT: SortKey = "display"

interface DeleteDialogState {
  open: boolean
  menu: Menu | null
  session: number
}

/** Sales menus: filters, quick availability toggle, and links to the create / edit pages. */
export default function MenusPage() {
  const { can } = useAuth()
  const canCreate = can("menus.create")
  const canUpdate = can("menus.update")
  const canDelete = can("menus.delete")
  const location = useLocation()
  const ids = { category: useId(), availability: useId(), sort: useId() }
  const categories = useMenuCategoryOptions()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const activeParameter = searchParams.get("active")
  const availableParameter = searchParams.get("available")
  const typeParameter = searchParams.get("type")
  const sortParameter = searchParams.get("sort")
  const sort: SortKey = sortParameter !== null && sortParameter in sortOptions ? (sortParameter as SortKey) : DEFAULT_SORT
  const type = isMenuType(typeParameter) ? typeParameter : null

  const params: MenuIndexParams = {
    search,
    menu_category_id: Number(searchParams.get("category")) || null,
    menu_type: type,
    is_active: readActiveFilter(activeParameter),
    is_available: readActiveFilter(availableParameter),
    sort_by: sortOptions[sort].sort_by,
    sort_direction: sortOptions[sort].sort_direction,
    page,
    per_page: perPage,
  }

  const { status, data, error, isFetching, reload } = usePaginatedResource(menuService.list, params)
  const [highlightedId, setHighlightedId] = useRowHighlight((location.state as { highlightId?: number } | null)?.highlightId ?? null)
  const [deleteDialog, setDeleteDialog] = useState<DeleteDialogState>({ open: false, menu: null, session: 0 })
  const [togglingIds, setTogglingIds] = useState<ReadonlySet<number>>(new Set())
  /** Availability saved by the quick toggle, shown until the list reloads. */
  const [availabilityOverrides, setAvailabilityOverrides] = useState<ReadonlyMap<number, boolean>>(new Map())

  useClampPage(page, data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || params.menu_category_id !== null || type !== null || params.is_active !== null || params.is_available !== null

  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, category: null, type: null, active: null, available: null })
  }

  const toggleAvailability = async (menu: Menu, isAvailable: boolean) => {
    setTogglingIds((current) => new Set(current).add(menu.id))
    setAvailabilityOverrides((current) => new Map(current).set(menu.id, isAvailable))

    try {
      await menuService.update(menu.id, { is_available: isAvailable })
      toast.success(isAvailable ? "Menu tersedia lagi" : "Menu ditandai habis", { id: `menu-availability-${menu.id}`, description: menu.name })
    } catch (toggleError) {
      setAvailabilityOverrides((current) => {
        const next = new Map(current)
        next.delete(menu.id)

        return next
      })
      toast.error("Ketersediaan gagal diubah", { id: `menu-availability-${menu.id}`, description: describeMenuError(toggleError, "menu", "Silakan coba lagi.") })
    } finally {
      setTogglingIds((current) => {
        const next = new Set(current)
        next.delete(menu.id)

        return next
      })
    }
  }

  const createButton = canCreate && (
    <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Link to="/menus/create" state={{ listSearch: location.search }}>
        <Plus className="size-4" aria-hidden="true" />
        Tambah menu
      </Link>
    </Button>
  )

  const items = data?.items ?? []
  const meta = data?.meta
  const hasActions = canUpdate || canDelete

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Master Menu" title="Data Menu" description="Menu yang dijual kepada pelanggan, lengkap dengan harga jual dan pilihan tambahannya." actions={createButton} />

      <section aria-label="Daftar menu" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nama atau kode menu…" label="Cari menu berdasarkan nama atau kode" />
            <SegmentFilter label="Filter jenis menu" options={typeSegments} value={type} onChange={(value) => updateParams({ type: value })} />
          </div>

          <div className="grid gap-3 @xl/toolbar:grid-cols-3">
            <ToolbarSelect id={ids.category} label="Kategori" value={params.menu_category_id ? String(params.menu_category_id) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {categories.items.map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                  {!category.is_active && <span className="text-xs text-amber-700"> · nonaktif</span>}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <ToolbarSelect
              id={ids.availability}
              label="Ketersediaan"
              value={availableParameter === "1" || availableParameter === "0" ? availableParameter : ALL_VALUE}
              onChange={(value) => updateParams({ available: value === ALL_VALUE ? null : value })}
            >
              <SelectItem value={ALL_VALUE}>Semua</SelectItem>
              <SelectItem value="1">Tersedia</SelectItem>
              <SelectItem value="0">Habis</SelectItem>
            </ToolbarSelect>
            <ToolbarSelect id={ids.sort} label="Urutkan" value={sort} onChange={(value) => updateParams({ sort: value === DEFAULT_SORT ? null : value })}>
              {Object.entries(sortOptions).map(([key, option]) => (
                <SelectItem key={key} value={key}>
                  {option.label}
                </SelectItem>
              ))}
            </ToolbarSelect>
          </div>

          <div className="flex flex-col gap-3 @xl/toolbar:flex-row @xl/toolbar:items-center @xl/toolbar:justify-between">
            <ResultSummary total={meta?.total} noun="menu" hasFilters={hasFilters} onReset={resetFilters} />
            <SegmentFilter label="Filter status" options={statusSegments} value={activeParameter === "1" || activeParameter === "0" ? activeParameter : null} onChange={(value) => updateParams({ active: value })} />
          </div>
        </div>

        <ListBody
          status={status}
          error={error}
          isFetching={isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="menu"
          emptyIcon={UtensilsCrossed}
          emptyDescription={canCreate ? "Tambahkan menu pertama, misalnya Nasi Goreng atau Es Teh Manis." : "Belum ada menu yang terdaftar."}
          emptyAction={createButton || undefined}
          onRetry={reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-245 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "pl-5")}>Menu</TableHead>
                  <TableHead className={cn(headClassName, "w-44")}>Kategori</TableHead>
                  <TableHead className={cn(headClassName, "w-32")}>Jenis</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>Harga jual</TableHead>
                  <TableHead className={cn(headClassName, "w-24 text-right")}>Tambahan</TableHead>
                  <TableHead className={cn(headClassName, "w-36")}>Ketersediaan</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  {hasActions && (
                    <TableHead className={cn(headClassName, "w-28 pr-5")}>
                      <span className="sr-only">Aksi</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((menu) => {
                  const typeDefinition = menuTypeDefinition(menu.menu_type)
                  const isAvailable = availabilityOverrides.get(menu.id) ?? menu.is_available

                  return (
                    <TableRow key={menu.id} className={cn("hover:bg-stone-50", menu.id === highlightedId && "animate-row-highlight")}>
                      <TableCell className="py-3 pl-5">
                        <div className="flex min-w-0 items-center gap-3">
                          <MenuThumbnail src={menu.image_url} icon={UtensilsCrossed} />
                          <div className="min-w-0">
                            <p className="max-w-65 truncate font-medium text-foreground" title={menu.name}>
                              {menu.name}
                            </p>
                            <CodePill value={menu.code} />
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        {menu.category ? (
                          <span className="flex min-w-0 flex-col">
                            <span className="max-w-40 truncate text-foreground" title={menu.category.name}>
                              {menu.category.name}
                            </span>
                            {!menu.category.is_active && <span className="text-[11px] text-amber-700">kategori nonaktif</span>}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="py-3">
                        <TypeBadge icon={typeDefinition.icon} label={menu.menu_type_label || typeDefinition.label} className={typeDefinition.badgeClassName} />
                      </TableCell>
                      <TableCell className="py-3 text-right font-semibold text-foreground tabular-nums">{formatRupiah(menu.price)}</TableCell>
                      <TableCell className="py-3 text-right text-muted-foreground tabular-nums">{menu.option_groups_count ? `${menu.option_groups_count} grup` : "—"}</TableCell>
                      <TableCell className="py-3">
                        <label className={cn("inline-flex items-center gap-2 text-sm", !canUpdate && "cursor-default")}>
                          <Switch
                            checked={isAvailable}
                            disabled={!canUpdate || togglingIds.has(menu.id)}
                            onCheckedChange={(checked) => void toggleAvailability(menu, checked)}
                            aria-label={`Ketersediaan ${menu.name}`}
                            className="data-checked:bg-emerald-600"
                          />
                          <span className={isAvailable ? "text-emerald-700" : "text-red-600"}>{isAvailable ? "Tersedia" : "Habis"}</span>
                        </label>
                      </TableCell>
                      <TableCell className="py-3">
                        <ActiveStatusBadge status={menu.is_active ? "active" : "inactive"} />
                      </TableCell>
                      {hasActions && (
                        <TableCell className="py-3 pr-5">
                          <div className="flex items-center justify-end gap-1">
                            {canUpdate && (
                              <IconAction
                                icon={Pencil}
                                label={`Edit menu ${menu.name}`}
                                tooltip="Edit"
                                asChild={
                                  <Link to={`/menus/${menu.id}/edit`} state={{ listSearch: location.search }} aria-label={`Edit menu ${menu.name}`}>
                                    <Pencil className="size-4" aria-hidden="true" />
                                  </Link>
                                }
                              />
                            )}
                            {canDelete && (
                              <IconAction
                                icon={Trash2}
                                label={`Hapus menu ${menu.name}`}
                                tooltip="Hapus"
                                tone="danger"
                                onClick={() => setDeleteDialog((current) => ({ open: true, menu, session: current.session + 1 }))}
                              />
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
        </ListBody>

        {status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="menu"
            disabled={isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      <DeleteMenuRecordDialog
        key={`delete-${deleteDialog.session}`}
        open={deleteDialog.open}
        onOpenChange={(open) => setDeleteDialog((current) => ({ ...current, open }))}
        record={deleteDialog.menu}
        entity="menu"
        usageNoun={null}
        inUseHint="Menu ini sudah tercatat di pesanan. Nonaktifkan agar tidak dijual lagi tanpa mengubah riwayatnya."
        deleteNote="Pemasangan menu tambahan & pendukungnya ikut dilepas."
        canDeactivate={canUpdate}
        remove={(menu) => menuService.remove(menu.id)}
        deactivate={(menu) => menuService.update(menu.id, { is_active: false })}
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

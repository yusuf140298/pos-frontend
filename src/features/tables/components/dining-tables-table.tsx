import { Pencil, Trash2, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { diningTableLabel } from "@/features/tables/lib/dining-table"
import { cn } from "@/lib/utils"
import type { DiningTable } from "@/types/table"

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" })
const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

interface DiningTablesTableProps {
  items: DiningTable[]
  firstRowNumber: number
  canUpdate: boolean
  canDelete: boolean
  onEdit: (table: DiningTable) => void
  onDelete: (table: DiningTable) => void
  highlightedId: number | null
}

/** Table from md up, stacked cards on phones; both share the row actions. */
export function DiningTablesTable({ items, firstRowNumber, canUpdate, canDelete, onEdit, onDelete, highlightedId }: DiningTablesTableProps) {
  const hasActions = canUpdate || canDelete

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "w-14 pl-5")}>No.</TableHead>
            <TableHead className={headClassName}>Meja</TableHead>
            <TableHead className={cn(headClassName, "w-48")}>Area</TableHead>
            <TableHead className={cn(headClassName, "w-32")}>Kapasitas</TableHead>
            <TableHead className={cn(headClassName, "w-32")}>Status</TableHead>
            <TableHead className={cn(headClassName, "hidden w-40 xl:table-cell")}>Diperbarui</TableHead>
            {hasActions && (
              <TableHead className={cn(headClassName, "w-28 pr-5 text-right")}>
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((table, index) => {
            const updatedAt = table.updated_at ? new Date(table.updated_at) : null

            return (
              <TableRow key={table.id} className={cn(table.id === highlightedId && "animate-row-highlight")}>
                <TableCell className="py-3.5 pl-5 text-muted-foreground tabular-nums">{firstRowNumber + index}</TableCell>
                <TableCell className="max-w-0 py-3.5 whitespace-normal">
                  <div className="flex min-w-0 items-center gap-3">
                    <TableNumberBadge number={table.table_number} isActive={table.is_active} />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{table.name || <span className="text-muted-foreground italic">Tanpa nama</span>}</p>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground" title={table.description ?? undefined}>
                        {table.description || <span className="italic">Tanpa deskripsi</span>}
                      </p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="py-3.5">
                  <AreaCell table={table} />
                </TableCell>
                <TableCell className="py-3.5">
                  <CapacityLabel capacity={table.capacity} />
                </TableCell>
                <TableCell className="py-3.5">
                  <ActiveStatusBadge status={table.is_active ? "active" : "inactive"} />
                </TableCell>
                <TableCell className="hidden py-3.5 text-muted-foreground xl:table-cell">
                  {updatedAt ? (
                    <time dateTime={table.updated_at ?? undefined} title={dateTimeFormatter.format(updatedAt)}>
                      {dateFormatter.format(updatedAt)}
                    </time>
                  ) : (
                    "—"
                  )}
                </TableCell>
                {hasActions && (
                  <TableCell className="py-3.5 pr-5">
                    <RowActions table={table} canUpdate={canUpdate} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <ul className="divide-y divide-border md:hidden">
        {items.map((table) => (
          <li key={table.id} className={cn("flex flex-col gap-3 px-4 py-4", table.id === highlightedId && "animate-row-highlight")}>
            <div className="flex items-start gap-3">
              <TableNumberBadge number={table.table_number} isActive={table.is_active} />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate font-medium text-foreground">{table.name || <span className="text-muted-foreground italic">Tanpa nama</span>}</p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <AreaCell table={table} />
                  <CapacityLabel capacity={table.capacity} />
                </div>
              </div>
              <ActiveStatusBadge status={table.is_active ? "active" : "inactive"} />
            </div>
            {hasActions && (
              <div className="flex justify-end">
                <RowActions table={table} canUpdate={canUpdate} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

function TableNumberBadge({ number, isActive }: { number: string; isActive: boolean }) {
  return (
    <span
      className={cn(
        "flex h-11 min-w-11 shrink-0 items-center justify-center rounded-xl px-2 font-mono text-sm font-semibold ring-1 ring-inset",
        isActive ? "bg-brand-light text-brand-dark ring-brand-soft" : "bg-stone-100 text-stone-500 ring-stone-200",
      )}
    >
      {number}
    </span>
  )
}

function AreaCell({ table }: { table: DiningTable }) {
  if (!table.area) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className="flex min-w-0 flex-col">
      <span className="max-w-42.5 truncate text-foreground" title={table.area.name}>
        {table.area.name}
      </span>
      <span className="font-mono text-[11px] text-muted-foreground">
        {table.area.code}
        {!table.area.is_active && <span className="font-sans text-amber-700"> · nonaktif</span>}
      </span>
    </span>
  )
}

function CapacityLabel({ capacity }: { capacity: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-foreground tabular-nums">
      <Users className="size-4 text-stone-400" aria-hidden="true" />
      {capacity} orang
    </span>
  )
}

interface RowActionsProps {
  table: DiningTable
  canUpdate: boolean
  canDelete: boolean
  onEdit: (table: DiningTable) => void
  onDelete: (table: DiningTable) => void
}

function RowActions({ table, canUpdate, canDelete, onEdit, onDelete }: RowActionsProps) {
  const label = diningTableLabel(table)

  return (
    <div className="flex items-center justify-end gap-1">
      {canUpdate && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit meja ${label}`}
              onClick={() => onEdit(table)}
              className="size-9 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark"
            >
              <Pencil className="size-4" aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Edit</TooltipContent>
        </Tooltip>
      )}
      {canDelete && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Hapus meja ${label}`}
              onClick={() => onDelete(table)}
              className="size-9 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Hapus</TooltipContent>
        </Tooltip>
      )}
    </div>
  )
}

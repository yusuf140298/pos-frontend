import { Pencil, Trash2, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { capitalize } from "@/features/simple-master-data/config"
import { cn } from "@/lib/utils"
import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" })
const numberFormatter = new Intl.NumberFormat("id-ID")

function formatDate(value: string | null): { short: string; full: string } | null {
  if (!value) {
    return null
  }

  const date = new Date(value)

  return Number.isNaN(date.getTime()) ? null : { short: dateFormatter.format(date), full: dateTimeFormatter.format(date) }
}

interface SimpleMasterDataTableProps {
  items: SimpleMasterDataRecord[]
  /** Lowercase noun for the column header and accessible names, e.g. "posisi". */
  label: string
  /** Number of the first row on this page (1-based), for the "No." column. */
  firstRowNumber: number
  canUpdate: boolean
  canDelete: boolean
  onEdit: (record: SimpleMasterDataRecord) => void
  onDelete: (record: SimpleMasterDataRecord) => void
  /** Row briefly highlighted after it was created or edited. */
  highlightedId: number | null
}

/**
 * Records as a table from md up, and as stacked cards on phones where seven columns
 * would not fit. Both share the same row actions.
 */
export function SimpleMasterDataTable({
  items,
  label,
  firstRowNumber,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  highlightedId,
}: SimpleMasterDataTableProps) {
  const hasActions = canUpdate || canDelete

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className="w-14 pl-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">No.</TableHead>
            <TableHead className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{capitalize(label)}</TableHead>
            <TableHead className="w-32 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Status</TableHead>
            <TableHead className="w-32 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Karyawan
            </TableHead>
            <TableHead className="hidden w-40 text-xs font-semibold tracking-wide text-muted-foreground uppercase lg:table-cell">
              Diperbarui
            </TableHead>
            {hasActions && (
              <TableHead className="w-28 pr-5 text-right text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((record, index) => {
            const updatedAt = formatDate(record.updated_at)

            return (
              <TableRow
                key={record.id}
                className={cn("group/row", record.id === highlightedId && "animate-row-highlight")}
              >
                <TableCell className="py-3.5 pl-5 text-muted-foreground tabular-nums">{firstRowNumber + index}</TableCell>
                <TableCell className="max-w-0 py-3.5 whitespace-normal">
                  <p className="truncate font-medium text-foreground">{record.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground" title={record.description ?? undefined}>
                    {record.description || <span className="italic">Tanpa deskripsi</span>}
                  </p>
                </TableCell>
                <TableCell className="py-3.5">
                  <ActiveStatusBadge status={record.status} />
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">
                  <EmployeeCount count={record.employees_count} />
                </TableCell>
                <TableCell className="hidden py-3.5 text-muted-foreground lg:table-cell">
                  {updatedAt ? <time dateTime={record.updated_at ?? undefined} title={updatedAt.full}>{updatedAt.short}</time> : "—"}
                </TableCell>
                {hasActions && (
                  <TableCell className="py-3.5 pr-5">
                    <RowActions record={record} label={label} canUpdate={canUpdate} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <ul className="divide-y divide-border md:hidden">
        {items.map((record) => {
          const updatedAt = formatDate(record.updated_at)

          return (
            <li
              key={record.id}
              className={cn("flex flex-col gap-3 px-4 py-4", record.id === highlightedId && "animate-row-highlight")}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{record.name}</p>
                  {record.description && (
                    <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{record.description}</p>
                  )}
                </div>
                <ActiveStatusBadge status={record.status} />
              </div>
              <div className="flex items-center justify-between gap-3">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <EmployeeCount count={record.employees_count} withLabel />
                  {updatedAt && <span>Diperbarui {updatedAt.short}</span>}
                </p>
                {hasActions && (
                  <RowActions record={record} label={label} canUpdate={canUpdate} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function EmployeeCount({ count, withLabel = false }: { count: number | undefined; withLabel?: boolean }) {
  if (count === undefined) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5", count === 0 ? "text-muted-foreground" : "font-medium text-foreground")}>
      <Users className="size-3.5 text-stone-400" aria-hidden="true" />
      {numberFormatter.format(count)}
      {withLabel ? " karyawan" : <span className="sr-only"> karyawan</span>}
    </span>
  )
}

interface RowActionsProps {
  record: SimpleMasterDataRecord
  label: string
  canUpdate: boolean
  canDelete: boolean
  onEdit: (record: SimpleMasterDataRecord) => void
  onDelete: (record: SimpleMasterDataRecord) => void
}

function RowActions({ record, label, canUpdate, canDelete, onEdit, onDelete }: RowActionsProps) {
  return (
    <div className="flex items-center justify-end gap-1">
      {canUpdate && (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit ${label} ${record.name}`}
              onClick={() => onEdit(record)}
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
              aria-label={`Hapus ${label} ${record.name}`}
              onClick={() => onDelete(record)}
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

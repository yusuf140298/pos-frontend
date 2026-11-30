import type { ReactNode } from "react"
import { Pencil, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { ProductReferenceRecord } from "@/features/product-references/config"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { cn } from "@/lib/utils"

const dateFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })
const dateTimeFormatter = new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short" })
const numberFormatter = new Intl.NumberFormat("id-ID")

interface ProductReferenceTableProps<TRecord extends ProductReferenceRecord> {
  items: TRecord[]
  /** Lowercase noun for accessible names, e.g. "kategori". */
  label: string
  codeLabel: string
  getCode: (record: TRecord) => string
  /** Optional count of using records, e.g. the number of tables in an area. */
  usageColumn?: { label: string; getValue: (record: TRecord) => number | undefined }
  /** Optional type badge column (e.g. the inventory type of a category). */
  typeColumn?: { label: string; render: (record: TRecord) => ReactNode }
  firstRowNumber: number
  canUpdate: boolean
  canDelete: boolean
  onEdit: (record: TRecord) => void
  onDelete: (record: TRecord) => void
  highlightedId: number | null
}

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

/** Table from md up, stacked cards on phones; both share the row actions. */
export function ProductReferenceTable<TRecord extends ProductReferenceRecord>({
  items,
  label,
  codeLabel,
  getCode,
  usageColumn,
  typeColumn,
  firstRowNumber,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  highlightedId,
}: ProductReferenceTableProps<TRecord>) {
  const hasActions = canUpdate || canDelete

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "w-14 pl-5")}>No.</TableHead>
            <TableHead className={headClassName}>Nama</TableHead>
            <TableHead className={cn(headClassName, "w-36")}>{codeLabel}</TableHead>
            {typeColumn && <TableHead className={cn(headClassName, "w-44")}>{typeColumn.label}</TableHead>}
            {usageColumn && <TableHead className={cn(headClassName, "w-28 text-right")}>{usageColumn.label}</TableHead>}
            <TableHead className={cn(headClassName, "w-32")}>Status</TableHead>
            <TableHead className={cn(headClassName, "hidden w-40 lg:table-cell")}>Diperbarui</TableHead>
            {hasActions && (
              <TableHead className={cn(headClassName, "w-28 pr-5 text-right")}>
                <span className="sr-only">Aksi</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((record, index) => {
            const updatedAt = record.updated_at ? new Date(record.updated_at) : null

            return (
              <TableRow key={record.id} className={cn(record.id === highlightedId && "animate-row-highlight")}>
                <TableCell className="py-3.5 pl-5 text-muted-foreground tabular-nums">{firstRowNumber + index}</TableCell>
                <TableCell className="max-w-0 py-3.5 whitespace-normal">
                  <p className="truncate font-medium text-foreground">{record.name}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground" title={record.description ?? undefined}>
                    {record.description || <span className="italic">Tanpa deskripsi</span>}
                  </p>
                </TableCell>
                <TableCell className="py-3.5">
                  <CodePill value={getCode(record)} />
                </TableCell>
                {typeColumn && <TableCell className="py-3.5">{typeColumn.render(record)}</TableCell>}
                {usageColumn && (
                  <TableCell className="py-3.5 text-right font-medium text-foreground tabular-nums">{numberFormatter.format(usageColumn.getValue(record) ?? 0)}</TableCell>
                )}
                <TableCell className="py-3.5">
                  <ActiveStatusBadge status={record.is_active ? "active" : "inactive"} />
                </TableCell>
                <TableCell className="hidden py-3.5 text-muted-foreground lg:table-cell">
                  {updatedAt ? (
                    <time dateTime={record.updated_at ?? undefined} title={dateTimeFormatter.format(updatedAt)}>
                      {dateFormatter.format(updatedAt)}
                    </time>
                  ) : (
                    "—"
                  )}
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
        {items.map((record) => (
          <li key={record.id} className={cn("flex flex-col gap-3 px-4 py-4", record.id === highlightedId && "animate-row-highlight")}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="font-medium text-foreground">{record.name}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <CodePill value={getCode(record)} />
                  {typeColumn?.render(record)}
                  {usageColumn && (
                    <span className="text-xs text-muted-foreground">
                      {numberFormatter.format(usageColumn.getValue(record) ?? 0)} {usageColumn.label.toLowerCase()}
                    </span>
                  )}
                </div>
                {record.description && <p className="line-clamp-2 text-sm text-muted-foreground">{record.description}</p>}
              </div>
              <ActiveStatusBadge status={record.is_active ? "active" : "inactive"} />
            </div>
            {hasActions && (
              <div className="flex justify-end">
                <RowActions record={record} label={label} canUpdate={canUpdate} canDelete={canDelete} onEdit={onEdit} onDelete={onDelete} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

function CodePill({ value }: { value: string }) {
  return (
    <span className="inline-flex max-w-full items-center truncate rounded-md bg-stone-100 px-2 py-0.5 font-mono text-xs font-medium text-stone-700 ring-1 ring-stone-200 ring-inset">
      {value}
    </span>
  )
}

interface RowActionsProps<TRecord extends ProductReferenceRecord> {
  record: TRecord
  label: string
  canUpdate: boolean
  canDelete: boolean
  onEdit: (record: TRecord) => void
  onDelete: (record: TRecord) => void
}

function RowActions<TRecord extends ProductReferenceRecord>({ record, label, canUpdate, canDelete, onEdit, onDelete }: RowActionsProps<TRecord>) {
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

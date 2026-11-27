import { ChevronRight, StickyNote, UserRound } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { StockOutPurposeBadge } from "@/features/stock-outs/components/stock-out-purpose-badge"
import { cn } from "@/lib/utils"
import type { StockOut } from "@/types/inventory"

interface StockOutsTableProps {
  items: StockOut[]
  /** Query string of the list, carried to the detail page and back. */
  listSearch: string
}

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

/** Stock-outs as a table from md up and as cards on phones; a row opens its detail. */
export function StockOutsTable({ items, listSearch }: StockOutsTableProps) {
  const navigate = useNavigate()
  const open = (stockOut: StockOut) => navigate(`/stock-outs/${stockOut.id}`, { state: { listSearch } })

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "pl-5")}>No. transaksi</TableHead>
            <TableHead className={cn(headClassName, "w-36")}>Tanggal</TableHead>
            <TableHead className={cn(headClassName, "w-44")}>Tujuan</TableHead>
            <TableHead className={cn(headClassName, "w-24 text-right")}>Jenis</TableHead>
            <TableHead className={cn(headClassName, "w-28 text-right")}>Total qty</TableHead>
            <TableHead className={cn(headClassName, "hidden xl:table-cell")}>Catatan</TableHead>
            <TableHead className={cn(headClassName, "hidden w-44 lg:table-cell")}>Dicatat oleh</TableHead>
            <TableHead className="w-10 pr-5">
              <span className="sr-only">Buka</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((stockOut) => {
            const date = formatTransactionDate(stockOut.transaction_date)

            return (
              <TableRow key={stockOut.id} onClick={() => open(stockOut)} className="group/row cursor-pointer">
                <TableCell className="py-3.5 pl-5">
                  <Link
                    to={`/stock-outs/${stockOut.id}`}
                    state={{ listSearch }}
                    onClick={(event) => event.stopPropagation()}
                    className="rounded font-mono text-sm font-semibold text-foreground underline-offset-4 outline-none group-hover/row:text-brand-dark hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {stockOut.transaction_number}
                  </Link>
                </TableCell>
                <TableCell className="py-3.5">
                  {date ? (
                    <time dateTime={stockOut.transaction_date ?? undefined} title={date.full} className="flex flex-col leading-tight">
                      <span className="text-foreground">{date.date}</span>
                      <span className="text-xs text-muted-foreground">{date.time}</span>
                    </time>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3.5">
                  <StockOutPurposeBadge purpose={stockOut.purpose} label={stockOut.purpose_label} />
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">{stockOut.items_count ?? "—"}</TableCell>
                <TableCell className="py-3.5 text-right font-semibold text-red-600 tabular-nums">
                  {stockOut.total_qty !== undefined ? `−${formatQuantity(stockOut.total_qty)}` : "—"}
                </TableCell>
                <TableCell className="hidden max-w-0 py-3.5 xl:table-cell">
                  <p className="truncate text-muted-foreground" title={stockOut.notes ?? undefined}>
                    {stockOut.notes || <span className="italic">Tanpa catatan</span>}
                  </p>
                </TableCell>
                <TableCell className="hidden py-3.5 lg:table-cell">
                  <Creator stockOut={stockOut} />
                </TableCell>
                <TableCell className="py-3.5 pr-5">
                  <ChevronRight aria-hidden="true" className="size-4 text-stone-300 transition-transform duration-200 group-hover/row:translate-x-0.5 group-hover/row:text-brand" />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <ul className="divide-y divide-border md:hidden">
        {items.map((stockOut) => {
          const date = formatTransactionDate(stockOut.transaction_date)

          return (
            <li key={stockOut.id}>
              <Link
                to={`/stock-outs/${stockOut.id}`}
                state={{ listSearch }}
                className="flex items-start gap-3 px-4 py-4 outline-none transition-colors hover:bg-stone-50 focus-visible:bg-brand-light"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-sm font-semibold text-foreground">{stockOut.transaction_number}</p>
                    <p className="shrink-0 text-sm font-semibold text-red-600 tabular-nums">
                      {stockOut.total_qty !== undefined ? `−${formatQuantity(stockOut.total_qty)}` : "—"}
                    </p>
                  </div>
                  <StockOutPurposeBadge purpose={stockOut.purpose} label={stockOut.purpose_label} />
                  <p className="text-xs text-muted-foreground">
                    {date ? `${date.date} · ${date.time}` : "—"} · {stockOut.items_count ?? 0} jenis barang
                  </p>
                  {stockOut.notes && (
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      <StickyNote className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{stockOut.notes}</span>
                    </p>
                  )}
                  <Creator stockOut={stockOut} />
                </div>
                <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-stone-300" />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}

function Creator({ stockOut }: { stockOut: StockOut }) {
  if (!stockOut.created_by) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm">
      <UserRound className="size-3.5 shrink-0 text-stone-400" aria-hidden="true" />
      <span className="truncate text-foreground" title={stockOut.created_by.name}>
        {stockOut.created_by.name}
      </span>
    </span>
  )
}

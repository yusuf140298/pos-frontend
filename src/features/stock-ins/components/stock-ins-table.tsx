import { ChevronRight, StickyNote, UserRound } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { cn } from "@/lib/utils"
import type { StockIn } from "@/types/inventory"

interface StockInsTableProps {
  items: StockIn[]
  /** Query string of the list, carried to the detail page and back. */
  listSearch: string
}

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

/**
 * Stock-ins as a table from md up and as cards on phones. The whole row opens the detail;
 * the transaction number is the keyboard-accessible link.
 */
export function StockInsTable({ items, listSearch }: StockInsTableProps) {
  const navigate = useNavigate()
  const open = (stockIn: StockIn) => navigate(`/stock-ins/${stockIn.id}`, { state: { listSearch } })

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "pl-5")}>No. transaksi</TableHead>
            <TableHead className={cn(headClassName, "w-40")}>Tanggal</TableHead>
            <TableHead className={cn(headClassName, "w-28 text-right")}>Jenis barang</TableHead>
            <TableHead className={cn(headClassName, "w-32 text-right")}>Total qty</TableHead>
            <TableHead className={cn(headClassName, "hidden lg:table-cell")}>Catatan</TableHead>
            <TableHead className={cn(headClassName, "w-44")}>Dicatat oleh</TableHead>
            <TableHead className="w-10 pr-5">
              <span className="sr-only">Buka</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((stockIn) => {
            const date = formatTransactionDate(stockIn.transaction_date)

            return (
              <TableRow key={stockIn.id} onClick={() => open(stockIn)} className="group/row cursor-pointer">
                <TableCell className="py-3.5 pl-5">
                  <Link
                    to={`/stock-ins/${stockIn.id}`}
                    state={{ listSearch }}
                    onClick={(event) => event.stopPropagation()}
                    className="rounded font-mono text-sm font-semibold text-foreground underline-offset-4 outline-none group-hover/row:text-brand-dark hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {stockIn.transaction_number}
                  </Link>
                </TableCell>
                <TableCell className="py-3.5">
                  {date ? (
                    <time dateTime={stockIn.transaction_date ?? undefined} title={date.full} className="flex flex-col leading-tight">
                      <span className="text-foreground">{date.date}</span>
                      <span className="text-xs text-muted-foreground">{date.time}</span>
                    </time>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">{stockIn.items_count ?? "—"}</TableCell>
                <TableCell className="py-3.5 text-right font-semibold text-foreground tabular-nums">
                  {stockIn.total_qty !== undefined ? formatQuantity(stockIn.total_qty) : "—"}
                </TableCell>
                <TableCell className="hidden max-w-0 py-3.5 lg:table-cell">
                  <p className="truncate text-muted-foreground" title={stockIn.notes ?? undefined}>
                    {stockIn.notes || <span className="italic">Tanpa catatan</span>}
                  </p>
                </TableCell>
                <TableCell className="py-3.5">
                  <Creator stockIn={stockIn} />
                </TableCell>
                <TableCell className="py-3.5 pr-5">
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 text-stone-300 transition-transform duration-200 group-hover/row:translate-x-0.5 group-hover/row:text-brand"
                  />
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <ul className="divide-y divide-border md:hidden">
        {items.map((stockIn) => {
          const date = formatTransactionDate(stockIn.transaction_date)

          return (
            <li key={stockIn.id}>
              <Link
                to={`/stock-ins/${stockIn.id}`}
                state={{ listSearch }}
                className="flex items-start gap-3 px-4 py-4 outline-none transition-colors hover:bg-stone-50 focus-visible:bg-brand-light"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-sm font-semibold text-foreground">{stockIn.transaction_number}</p>
                    <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                      {stockIn.total_qty !== undefined ? formatQuantity(stockIn.total_qty) : "—"}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {date ? `${date.date} · ${date.time}` : "—"} · {stockIn.items_count ?? 0} jenis barang
                  </p>
                  {stockIn.notes && (
                    <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                      <StickyNote className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{stockIn.notes}</span>
                    </p>
                  )}
                  <Creator stockIn={stockIn} />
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

function Creator({ stockIn }: { stockIn: StockIn }) {
  if (!stockIn.created_by) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className="flex min-w-0 items-center gap-1.5 text-sm">
      <UserRound className="size-3.5 shrink-0 text-stone-400" aria-hidden="true" />
      <span className="truncate text-foreground" title={stockIn.created_by.name}>
        {stockIn.created_by.name}
      </span>
    </span>
  )
}

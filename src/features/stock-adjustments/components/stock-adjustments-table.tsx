import { ChevronRight, UserRound } from "lucide-react"
import { Link, useNavigate } from "react-router-dom"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatQuantity, formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { AdjustmentTypeBadge } from "@/features/stock-adjustments/components/adjustment-type-badge"
import { adjustmentTypeDefinition } from "@/features/stock-adjustments/config/adjustment-types"
import { cn } from "@/lib/utils"
import type { StockAdjustment } from "@/types/inventory"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

function totalLabel(adjustment: StockAdjustment): string {
  if (adjustment.total_adjustment_qty === undefined) {
    return "—"
  }

  return `${adjustmentTypeDefinition(adjustment.adjustment_type).sign}${formatQuantity(adjustment.total_adjustment_qty)}`
}

/** Stock adjustments as a table from md up and as cards on phones; a row opens its detail. */
export function StockAdjustmentsTable({ items, listSearch }: { items: StockAdjustment[]; listSearch: string }) {
  const navigate = useNavigate()

  return (
    <>
      <Table className="hidden md:table">
        <TableHeader>
          <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
            <TableHead className={cn(headClassName, "pl-5")}>No. transaksi</TableHead>
            <TableHead className={cn(headClassName, "w-36")}>Tanggal</TableHead>
            <TableHead className={cn(headClassName, "w-44")}>Jenis</TableHead>
            <TableHead className={headClassName}>Alasan</TableHead>
            <TableHead className={cn(headClassName, "w-20 text-right")}>Barang</TableHead>
            <TableHead className={cn(headClassName, "w-28 text-right")}>Selisih</TableHead>
            <TableHead className={cn(headClassName, "hidden w-44 xl:table-cell")}>Dicatat oleh</TableHead>
            <TableHead className="w-10 pr-5">
              <span className="sr-only">Buka</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((adjustment) => {
            const date = formatTransactionDate(adjustment.transaction_date)
            const isIncrease = adjustment.adjustment_type === "INCREASE"

            return (
              <TableRow
                key={adjustment.id}
                onClick={() => navigate(`/stock-adjustments/${adjustment.id}`, { state: { listSearch } })}
                className="group/row cursor-pointer"
              >
                <TableCell className="py-3.5 pl-5">
                  <Link
                    to={`/stock-adjustments/${adjustment.id}`}
                    state={{ listSearch }}
                    onClick={(event) => event.stopPropagation()}
                    className="rounded font-mono text-sm font-semibold text-foreground underline-offset-4 outline-none group-hover/row:text-brand-dark hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {adjustment.transaction_number}
                  </Link>
                </TableCell>
                <TableCell className="py-3.5">
                  {date ? (
                    <time dateTime={adjustment.transaction_date ?? undefined} title={date.full} className="flex flex-col leading-tight">
                      <span className="text-foreground">{date.date}</span>
                      <span className="text-xs text-muted-foreground">{date.time}</span>
                    </time>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="py-3.5">
                  <AdjustmentTypeBadge type={adjustment.adjustment_type} label={adjustment.adjustment_type_label} />
                </TableCell>
                <TableCell className="max-w-0 py-3.5">
                  <p className="truncate text-foreground" title={adjustment.reason}>
                    {adjustment.reason}
                  </p>
                </TableCell>
                <TableCell className="py-3.5 text-right tabular-nums">{adjustment.items_count ?? "—"}</TableCell>
                <TableCell className={cn("py-3.5 text-right font-semibold tabular-nums", isIncrease ? "text-emerald-700" : "text-red-600")}>{totalLabel(adjustment)}</TableCell>
                <TableCell className="hidden py-3.5 xl:table-cell">
                  {adjustment.created_by ? (
                    <span className="flex min-w-0 items-center gap-1.5 text-sm">
                      <UserRound className="size-3.5 shrink-0 text-stone-400" aria-hidden="true" />
                      <span className="truncate text-foreground">{adjustment.created_by.name}</span>
                    </span>
                  ) : (
                    "—"
                  )}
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
        {items.map((adjustment) => {
          const date = formatTransactionDate(adjustment.transaction_date)

          return (
            <li key={adjustment.id}>
              <Link
                to={`/stock-adjustments/${adjustment.id}`}
                state={{ listSearch }}
                className="flex items-start gap-3 px-4 py-4 outline-none transition-colors hover:bg-stone-50 focus-visible:bg-brand-light"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-mono text-sm font-semibold text-foreground">{adjustment.transaction_number}</p>
                    <p
                      className={cn(
                        "shrink-0 text-sm font-semibold tabular-nums",
                        adjustment.adjustment_type === "INCREASE" ? "text-emerald-700" : "text-red-600",
                      )}
                    >
                      {totalLabel(adjustment)}
                    </p>
                  </div>
                  <AdjustmentTypeBadge type={adjustment.adjustment_type} label={adjustment.adjustment_type_label} />
                  <p className="truncate text-sm text-foreground">{adjustment.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    {date ? `${date.date} · ${date.time}` : "—"} · {adjustment.items_count ?? 0} jenis barang
                  </p>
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

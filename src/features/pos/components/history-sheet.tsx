import { useState } from "react"
import { Loader2, Play, Printer, ReceiptText, RefreshCw, Search, Undo2, XCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { formatTransactionDate } from "@/features/inventory/lib/inventory-format"
import { describePosError, orderTypeLabels, todayDate, transactionStatuses } from "@/features/pos/lib/pos-messages"
import { printLines, type PaperWidth } from "@/features/pos/lib/pos-print"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { posService } from "@/services/pos.service"
import type { PosTransaction } from "@/types/pos"

interface HistorySheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  paper: PaperWidth
  canCancel: boolean
  canRefund: boolean
  activeId: number | null
  /** Continue a draft or an order waiting for payment. */
  onResume: (transaction: PosTransaction) => void
}

/** Today's orders: resume unpaid ones, reprint receipts, cancel or refund. */
export function HistorySheet({ open, onOpenChange, paper, canCancel, canRefund, activeId, onResume }: HistorySheetProps) {
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [action, setAction] = useState<{ kind: "cancel" | "refund"; transaction: PosTransaction } | null>(null)
  const [busyId, setBusyId] = useState<number | null>(null)
  const today = todayDate()

  const { status, data, error, isFetching, reload } = usePaginatedResource(posService.listTransactions, {
    search: query,
    status: null,
    start_date: today,
    end_date: today,
    page: 1,
    per_page: 50,
  })

  const printReceipt = async (transaction: PosTransaction) => {
    setBusyId(transaction.id)

    try {
      const document = await posService.receipt(transaction.id, paper)
      printLines(document.printable.lines, document.printable.paper, "Struk")
    } catch (printError) {
      toast.error("Struk gagal dicetak", { description: describePosError(printError, "Silakan coba lagi.") })
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <ReceiptText className="size-5 text-brand" aria-hidden="true" />
            Transaksi hari ini
          </SheetTitle>
          <SheetDescription>Lanjutkan pesanan yang belum dibayar, cetak ulang struk, atau batalkan.</SheetDescription>
        </SheetHeader>

        <div className="flex gap-2 border-b border-border p-4">
          <form
            role="search"
            className="relative flex-1"
            onSubmit={(event) => {
              event.preventDefault()
              setQuery(search.trim())
            }}
          >
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nomor transaksi…" aria-label="Cari nomor transaksi" className="h-10 rounded-xl pl-9" />
          </form>
          <Button variant="outline" size="icon" aria-label="Muat ulang" onClick={reload} className="size-10 rounded-xl">
            {isFetching ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
          </Button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {status === "loading" ? (
            <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Memuat transaksi…
            </p>
          ) : status === "error" ? (
            <p className="px-5 py-12 text-center text-sm text-red-700">{describePosError(error, "Transaksi tidak dapat dimuat.")}</p>
          ) : (data?.items.length ?? 0) === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted-foreground">Belum ada transaksi hari ini.</p>
          ) : (
            <ul className="divide-y divide-border">
              {data?.items.map((transaction) => {
                const statusInfo = transactionStatuses[transaction.status]
                const date = formatTransactionDate(transaction.paid_at ?? transaction.created_at)
                const isOpen = transaction.status === "DRAFT" || transaction.status === "PENDING_PAYMENT"
                const isPaid = ["PAID", "PROCESSING", "READY", "COMPLETED"].includes(transaction.status)

                return (
                  <li key={transaction.id} className={cn("space-y-2 px-5 py-4", transaction.id === activeId && "bg-brand-light/40")}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-bold text-foreground">{transaction.transaction_number ?? `Draft #${transaction.id}`}</p>
                        <p className="text-xs text-muted-foreground">
                          {date?.time ?? "—"}
                          {transaction.order_type && ` · ${orderTypeLabels[transaction.order_type]}`}
                          {transaction.table && ` · Meja ${transaction.table.table_number}`}
                          {transaction.queue && ` · Antrean ${transaction.queue.queue_number}`}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-bold tabular-nums">{formatRupiah(transaction.grand_total)}</p>
                        <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset", statusInfo.className)}>{statusInfo.label}</span>
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {isOpen && transaction.id !== activeId && (
                        <Button size="sm" onClick={() => onResume(transaction)} className="h-9 gap-1.5 rounded-lg">
                          <Play className="size-3.5" aria-hidden="true" />
                          Lanjutkan
                        </Button>
                      )}
                      {isPaid && (
                        <Button size="sm" variant="outline" disabled={busyId === transaction.id} onClick={() => void printReceipt(transaction)} className="h-9 gap-1.5 rounded-lg">
                          <Printer className="size-3.5" aria-hidden="true" />
                          Struk
                        </Button>
                      )}
                      {isOpen && canCancel && transaction.transaction_number && (
                        <Button size="sm" variant="outline" onClick={() => setAction({ kind: "cancel", transaction })} className="h-9 gap-1.5 rounded-lg text-red-600 hover:bg-red-50">
                          <XCircle className="size-3.5" aria-hidden="true" />
                          Batalkan
                        </Button>
                      )}
                      {isPaid && canRefund && (
                        <Button size="sm" variant="outline" onClick={() => setAction({ kind: "refund", transaction })} className="h-9 gap-1.5 rounded-lg text-red-600 hover:bg-red-50">
                          <Undo2 className="size-3.5" aria-hidden="true" />
                          Refund
                        </Button>
                      )}
                    </div>
                    {action?.transaction.id === transaction.id && (
                      <ReasonForm
                        kind={action.kind}
                        onCancel={() => setAction(null)}
                        onDone={() => {
                          setAction(null)
                          reload()
                        }}
                        transaction={transaction}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function ReasonForm({ kind, transaction, onCancel, onDone }: { kind: "cancel" | "refund"; transaction: PosTransaction; onCancel: () => void; onDone: () => void }) {
  const [reason, setReason] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  const submit = async () => {
    setIsSaving(true)

    try {
      await (kind === "cancel" ? posService.cancel(transaction.id, reason.trim()) : posService.refund(transaction.id, reason.trim()))
      toast.success(kind === "cancel" ? "Pesanan dibatalkan" : "Pesanan di-refund", { description: transaction.transaction_number ?? undefined })
      onDone()
    } catch (actionError) {
      toast.error(kind === "cancel" ? "Pembatalan gagal" : "Refund gagal", { description: describePosError(actionError, "Silakan coba lagi.") })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3 animate-in fade-in-0 slide-in-from-top-1 duration-150">
      <label htmlFor={`reason-${transaction.id}`} className="text-xs font-semibold text-red-900">
        Alasan {kind === "cancel" ? "pembatalan" : "refund"}
      </label>
      <Textarea id={`reason-${transaction.id}`} value={reason} onChange={(event) => setReason(event.target.value)} maxLength={255} rows={2} autoFocus className="resize-none rounded-lg bg-card" />
      {kind === "refund" && <p className="text-xs text-red-800">Uang dikembalikan di luar sistem (tunai / EDC). Refund mencatat pesanan sebagai dikembalikan.</p>}
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="ghost" onClick={onCancel} disabled={isSaving} className="h-9 rounded-lg">
          Batal
        </Button>
        <Button size="sm" onClick={() => void submit()} disabled={isSaving || reason.trim() === ""} className="h-9 rounded-lg bg-red-600 text-white hover:bg-red-700">
          {isSaving && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
          {kind === "cancel" ? "Batalkan pesanan" : "Proses refund"}
        </Button>
      </div>
    </div>
  )
}

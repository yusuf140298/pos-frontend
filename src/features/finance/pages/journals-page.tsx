import { useId, useState } from "react"
import { BookOpen, Eye, Landmark, Plus, Send, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ConfirmDialog, DateRangeFilter, ReasonDialog, StatusPill } from "@/features/finance/components/finance-ui"
import { ManualJournalDialog, SettlementDialog } from "@/features/finance/components/journal-dialogs"
import { JournalLinesTable } from "@/features/finance/components/journal-lines-table"
import { useAccounts } from "@/features/finance/hooks/use-accounts"
import { describeFinanceError, journalStatuses, sourceLabel, sourceTypes } from "@/features/finance/lib/finance-labels"
import { IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatCalendarDate } from "@/lib/format"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import type { JournalEntry } from "@/types/finance"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const statusSegments = [
  { value: null, label: "Semua" },
  { value: "POSTED", label: "Diposting" },
  { value: "DRAFT", label: "Draft" },
] as const
const readDate = (value: string | null) => (value && DATE_PATTERN.test(value) ? value : null)

type Action = { kind: "post" | "delete" | "reverse"; journal: JournalEntry } | null

/** Journals from every source, manual journals, and QRIS / EDC settlements. Posted journals are immutable. */
export default function JournalsPage() {
  const { can } = useAuth()
  const canCreate = can("financial_journals.create")
  const canPost = can("financial_journals.post")
  const canReverse = can("financial_journals.reverse")
  const sourceId = useId()
  const accounts = useAccounts()

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const status = searchParams.get("status") === "POSTED" || searchParams.get("status") === "DRAFT" ? searchParams.get("status") : null
  const source = searchParams.get("source")
  const from = readDate(searchParams.get("from"))
  const to = readDate(searchParams.get("to"))

  const list = usePaginatedResource(financeRecordsService.journals.list, { search, status, source_type: source, start_date: from, end_date: from && to && to < from ? null : to, page, per_page: perPage })
  const [highlightedId, setHighlightedId] = useRowHighlight()
  const [detail, setDetail] = useState<JournalEntry | null>(null)
  const [dialog, setDialog] = useState<"manual" | "settlement" | null>(null)
  const [action, setAction] = useState<Action>(null)

  useClampPage(page, list.data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || status !== null || source !== null || from !== null || to !== null
  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null, source: null, from: null, to: null })
  }

  const openDetail = async (journal: JournalEntry) => {
    try {
      setDetail(await financeRecordsService.journals.get(journal.id))
    } catch (error) {
      toast.error("Detail tidak dapat dimuat", { description: describeFinanceError(error, "Silakan coba lagi.") })
    }
  }

  const done = (journal: JournalEntry | null, message: string) => {
    toast.success(message, { description: journal?.journal_number })

    if (journal) {
      setHighlightedId(journal.id)
    }

    setDetail(null)
    list.reload()
  }

  const items = list.data?.items ?? []
  const meta = list.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Keuangan"
        title="Jurnal"
        description="Semua jurnal dari kasir, inventori, pengeluaran, dan jurnal manual. Jurnal yang sudah diposting tidak bisa diubah; koreksi dengan membaliknya."
        actions={
          <div className="flex flex-wrap gap-2">
            {canPost && (
              <Button variant="outline" onClick={() => setDialog("settlement")} className="h-10 gap-2 rounded-xl px-4">
                <Landmark className="size-4" aria-hidden="true" />
                Settlement
              </Button>
            )}
            {canCreate && (
              <Button onClick={() => setDialog("manual")} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Plus className="size-4" aria-hidden="true" />
                Jurnal manual
              </Button>
            )}
          </div>
        }
      />

      <section aria-label="Daftar jurnal" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nomor, keterangan, referensi…" label="Cari jurnal" />
            <SegmentFilter label="Filter status" options={statusSegments} value={status} onChange={(value) => updateParams({ status: value })} />
          </div>
          <div className="grid gap-3 @xl/toolbar:grid-cols-2">
            <ToolbarSelect id={sourceId} label="Sumber" value={source ?? ALL_VALUE} onChange={(value) => updateParams({ source: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua sumber</SelectItem>
              {sourceTypes.map((type) => (
                <SelectItem key={type} value={type}>
                  {sourceLabel(type)}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <DateRangeFilter from={from} to={to} onChange={(changes) => updateParams({ ...(changes.from !== undefined && { from: changes.from }), ...(changes.to !== undefined && { to: changes.to }) })} />
          </div>
          <ResultSummary total={meta?.total} noun="jurnal" hasFilters={hasFilters} onReset={resetFilters} />
        </div>

        <ListBody
          status={list.status}
          error={list.error}
          isFetching={list.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="jurnal"
          emptyIcon={BookOpen}
          emptyDescription="Jurnal dibuat otomatis dari penjualan, barang masuk/keluar, dan pengeluaran yang diposting."
          onRetry={list.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-245 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "w-32 pl-5")}>Tanggal</TableHead>
                  <TableHead className={headClassName}>Jurnal</TableHead>
                  <TableHead className={cn(headClassName, "w-40")}>Sumber</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>Nominal</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  <TableHead className={cn(headClassName, "w-40 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((journal) => (
                  <TableRow key={journal.id} className={cn("hover:bg-stone-50", journal.id === highlightedId && "animate-row-highlight")}>
                    <TableCell className="py-3 pl-5 whitespace-nowrap">{formatCalendarDate(journal.journal_date)}</TableCell>
                    <TableCell className="max-w-0 py-3 whitespace-normal">
                      <p className="truncate font-medium">{journal.description}</p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {journal.journal_number}
                        {journal.reference && ` · ${journal.reference}`}
                        {journal.reversed_by && <span className="font-sans text-amber-700"> · dibalik oleh {journal.reversed_by.journal_number}</span>}
                      </p>
                    </TableCell>
                    <TableCell className="py-3 text-sm text-muted-foreground">{sourceLabel(journal.source_type)}</TableCell>
                    <TableCell className="py-3 text-right font-semibold tabular-nums">{formatRupiah(journal.total_debit)}</TableCell>
                    <TableCell className="py-3">
                      <StatusPill label={journalStatuses[journal.status].label} className={journalStatuses[journal.status].className} />
                    </TableCell>
                    <TableCell className="py-3 pr-5">
                      <div className="flex items-center justify-end gap-1">
                        <IconAction icon={Eye} label={`Detail ${journal.journal_number}`} tooltip="Detail" onClick={() => void openDetail(journal)} />
                        {journal.status === "DRAFT" && canPost && <IconAction icon={Send} label={`Posting ${journal.journal_number}`} tooltip="Posting" onClick={() => setAction({ kind: "post", journal })} />}
                        {journal.status === "DRAFT" && canCreate && journal.source_type === "manual" && (
                          <IconAction icon={Trash2} label={`Hapus ${journal.journal_number}`} tooltip="Hapus draft" tone="danger" onClick={() => setAction({ kind: "delete", journal })} />
                        )}
                        {journal.status === "POSTED" && canReverse && !journal.reversed_by && journal.source_type !== "journal_reversal" && (
                          <IconAction icon={Undo2} label={`Balik ${journal.journal_number}`} tooltip="Balik (koreksi)" tone="danger" onClick={() => setAction({ kind: "reverse", journal })} />
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {list.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="jurnal"
            disabled={list.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      {dialog === "manual" && <ManualJournalDialog accounts={accounts} canPost={canPost} onClose={() => setDialog(null)} onSaved={(journal) => (setDialog(null), done(journal, "Jurnal tersimpan"))} />}
      {dialog === "settlement" && <SettlementDialog accounts={accounts} onClose={() => setDialog(null)} onSaved={(journal) => (setDialog(null), done(journal, "Settlement dicatat"))} />}

      {action?.kind === "post" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Posting jurnal?"
          description={`${action.journal.journal_number} akan masuk laporan dan tidak bisa diubah lagi.`}
          confirmLabel="Ya, posting"
          onConfirm={async () => {
            try {
              done(await financeRecordsService.journals.post(action.journal.id), "Jurnal diposting")

              return true
            } catch (error) {
              toast.error("Posting gagal", { description: describeFinanceError(error, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
      {action?.kind === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Hapus draft jurnal?"
          description={`Draft ${action.journal.journal_number} dihapus. Hanya draft manual yang bisa dihapus.`}
          confirmLabel="Ya, hapus"
          tone="danger"
          onConfirm={async () => {
            try {
              await financeRecordsService.journals.remove(action.journal.id)
              done(null, "Draft jurnal dihapus")

              return true
            } catch (error) {
              toast.error("Draft gagal dihapus", { description: describeFinanceError(error, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
      {action?.kind === "reverse" && (
        <ReasonDialog
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Balik jurnal?"
          description={`Jurnal pembalik dibuat untuk ${action.journal.journal_number} (${formatRupiah(action.journal.total_debit)}). Jurnal asli tetap tersimpan.`}
          confirmLabel="Balik jurnal"
          onConfirm={async (reason) => {
            try {
              done(await financeRecordsService.journals.reverse(action.journal.id, reason), "Jurnal dibalik")

              return true
            } catch (error) {
              toast.error("Pembalikan gagal", { description: describeFinanceError(error, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}

      <Sheet open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-xl">
          {detail && (
            <>
              <SheetHeader>
                <SheetTitle>{detail.description}</SheetTitle>
                <SheetDescription>
                  <span className="font-mono">{detail.journal_number}</span> · {formatCalendarDate(detail.journal_date)} · {sourceLabel(detail.source_type)}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-4 px-4 pb-6">
                <div className="flex flex-wrap gap-2 text-xs">
                  <StatusPill label={journalStatuses[detail.status].label} className={journalStatuses[detail.status].className} />
                  {detail.journal_event && <StatusPill label={detail.journal_event} className="bg-stone-100 font-mono text-stone-700 ring-stone-200" />}
                  {detail.reversal_of && <StatusPill label={`Membalik ${detail.reversal_of.journal_number}`} className="bg-amber-50 text-amber-800 ring-amber-200" />}
                  {detail.reversed_by && <StatusPill label={`Dibalik oleh ${detail.reversed_by.journal_number}`} className="bg-amber-50 text-amber-800 ring-amber-200" />}
                </div>
                {detail.reference && <p className="text-sm text-muted-foreground">Referensi: {detail.reference}</p>}
                {detail.lines && <JournalLinesTable lines={detail.lines} />}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

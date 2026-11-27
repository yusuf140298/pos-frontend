import { useCallback, useId, useState, type ReactNode } from "react"
import { Ban, Eye, Pencil, Plus, Receipt, Send, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { ExpenseFormDialog } from "@/features/finance/components/expense-form-dialog"
import { ConfirmDialog, DateRangeFilter, ReasonDialog, StatusPill } from "@/features/finance/components/finance-ui"
import { JournalLinesTable } from "@/features/finance/components/journal-lines-table"
import { useAccounts } from "@/features/finance/hooks/use-accounts"
import { describeFinanceError, expenseStatuses, transactionTypeDefinition } from "@/features/finance/lib/finance-labels"
import { IconAction, ListBody, ResultSummary, SearchBox, SegmentFilter, ToolbarSelect } from "@/features/menus/components/menu-list-ui"
import { useApiResource } from "@/hooks/use-api-resource"
import { DEFAULT_PER_PAGE, useClampPage, useListUrlState, useRowHighlight } from "@/hooks/use-list-url-state"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { formatCalendarDate } from "@/lib/format"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import type { Expense, ExpenseStatus } from "@/types/finance"

const ALL_VALUE = "all"
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
const statusSegments = [{ value: null, label: "Semua" }, ...(Object.keys(expenseStatuses) as ExpenseStatus[]).map((status) => ({ value: status, label: expenseStatuses[status].label }))]
const readDate = (value: string | null) => (value && DATE_PATTERN.test(value) ? value : null)

type Action = { kind: "post" | "cancel" | "reverse"; expense: Expense } | null

/** Expenses: drafts, posting (creates the journal), cancelling drafts and reversing posted ones. */
export default function ExpensesPage() {
  const { can } = useAuth()
  const canCreate = can("financial_expenses.create")
  const canUpdate = can("financial_expenses.update")
  const canDelete = can("financial_expenses.delete")
  const canPost = can("financial_expenses.post")
  const categoryFilterId = useId()
  const accounts = useAccounts()

  const loadCategories = useCallback(async (signal: AbortSignal) => (await financeRecordsService.expenseCategories.list({ page: 1, per_page: 200 }, signal)).items, [])
  const categories = useApiResource(loadCategories)

  const { searchParams, search, page, perPage, updateParams, searchInput, changeSearch, clearSearchInput } = useListUrlState()
  const statusParameter = searchParams.get("status")
  const status = statusParameter && statusParameter in expenseStatuses ? statusParameter : null
  const categoryId = Number(searchParams.get("category")) || null
  const from = readDate(searchParams.get("from"))
  const to = readDate(searchParams.get("to"))

  const params = { search, status, expense_category_id: categoryId, start_date: from, end_date: from && to && to < from ? null : to, page, per_page: perPage }
  const list = usePaginatedResource(financeRecordsService.expenses.list, params)
  const [highlightedId, setHighlightedId] = useRowHighlight()
  const [form, setForm] = useState<{ open: boolean; expense: Expense | null; session: number }>({ open: false, expense: null, session: 0 })
  const [detail, setDetail] = useState<Expense | null>(null)
  const [action, setAction] = useState<Action>(null)
  const [actionSession, setActionSession] = useState(0)

  useClampPage(page, list.data?.meta.last_page, updateParams)

  const hasFilters = search !== "" || status !== null || categoryId !== null || from !== null || to !== null
  const resetFilters = () => {
    clearSearchInput()
    updateParams({ q: null, status: null, category: null, from: null, to: null })
  }

  const openAction = (kind: "post" | "cancel" | "reverse", expense: Expense) => {
    setActionSession((session) => session + 1)
    setAction({ kind, expense })
  }

  const runAction = async (run: () => Promise<Expense>, success: string) => {
    try {
      const updated = await run()
      toast.success(success, { description: updated.expense_number ?? updated.description })
      setHighlightedId(updated.id)
      list.reload()
      setDetail((current) => (current?.id === updated.id ? null : current))

      return true
    } catch (error) {
      toast.error("Tindakan gagal", { description: describeFinanceError(error, "Silakan coba lagi.") })

      return false
    }
  }

  const openDetail = async (expense: Expense) => {
    try {
      setDetail(await financeRecordsService.expenses.get(expense.id))
    } catch (error) {
      toast.error("Detail tidak dapat dimuat", { description: describeFinanceError(error, "Silakan coba lagi.") })
    }
  }

  const createButton = canCreate && (
    <Button onClick={() => setForm((current) => ({ open: true, expense: null, session: current.session + 1 }))} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Catat pengeluaran
    </Button>
  )

  const items = list.data?.items ?? []
  const meta = list.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Keuangan" title="Pengeluaran" description="Catat biaya, pembelian aset, dan pembayaran utang. Hanya pengeluaran yang diposting yang masuk laporan." actions={createButton} />

      <section aria-label="Daftar pengeluaran" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <div className="@container/toolbar space-y-3 border-b border-border p-4 sm:p-5">
          <div className="flex flex-col gap-3 @3xl/toolbar:flex-row @3xl/toolbar:items-center @3xl/toolbar:justify-between">
            <SearchBox value={searchInput} onChange={changeSearch} placeholder="Cari nomor, keterangan, vendor…" label="Cari pengeluaran" />
            <SegmentFilter label="Filter status" options={statusSegments} value={status} onChange={(value) => updateParams({ status: value })} />
          </div>
          <div className="grid gap-3 @xl/toolbar:grid-cols-2">
            <ToolbarSelect id={categoryFilterId} label="Kategori" value={categoryId ? String(categoryId) : ALL_VALUE} onChange={(value) => updateParams({ category: value === ALL_VALUE ? null : value })}>
              <SelectItem value={ALL_VALUE}>Semua kategori</SelectItem>
              {(categories.data ?? []).map((category) => (
                <SelectItem key={category.id} value={String(category.id)}>
                  {category.name}
                </SelectItem>
              ))}
            </ToolbarSelect>
            <DateRangeFilter from={from} to={to} onChange={(changes) => updateParams({ ...(changes.from !== undefined && { from: changes.from }), ...(changes.to !== undefined && { to: changes.to }) })} />
          </div>
          <ResultSummary total={meta?.total} noun="pengeluaran" hasFilters={hasFilters} onReset={resetFilters} />
        </div>

        <ListBody
          status={list.status}
          error={list.error}
          isFetching={list.isFetching}
          isEmpty={items.length === 0}
          hasFilters={hasFilters}
          noun="pengeluaran"
          emptyIcon={Receipt}
          emptyDescription={canCreate ? "Catat pengeluaran pertama, misalnya tagihan listrik atau gaji." : "Belum ada pengeluaran yang dicatat."}
          emptyAction={createButton || undefined}
          onRetry={list.reload}
          onResetFilters={resetFilters}
        >
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full min-w-245 caption-bottom text-sm">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className={cn(headClassName, "w-32 pl-5")}>Tanggal</TableHead>
                  <TableHead className={headClassName}>Pengeluaran</TableHead>
                  <TableHead className={cn(headClassName, "w-52")}>Dibayar dari</TableHead>
                  <TableHead className={cn(headClassName, "w-36 text-right")}>Nominal</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  <TableHead className={cn(headClassName, "w-44 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((expense) => {
                  const statusInfo = expenseStatuses[expense.status]
                  const isDraft = expense.status === "DRAFT"

                  return (
                    <TableRow key={expense.id} className={cn("hover:bg-stone-50", expense.id === highlightedId && "animate-row-highlight")}>
                      <TableCell className="py-3 pl-5 whitespace-nowrap">{formatCalendarDate(expense.expense_date)}</TableCell>
                      <TableCell className="max-w-0 py-3 whitespace-normal">
                        <p className="truncate font-medium text-foreground">{expense.description}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {expense.expense_number && <span className="font-mono">{expense.expense_number} · </span>}
                          {expense.category?.name ?? "—"} · {transactionTypeDefinition(expense.transaction_type).label}
                          {expense.vendor_name && ` · ${expense.vendor_name}`}
                        </p>
                      </TableCell>
                      <TableCell className="py-3 text-xs text-muted-foreground">{expense.payment_account ? `${expense.payment_account.code} ${expense.payment_account.name}` : "—"}</TableCell>
                      <TableCell className="py-3 text-right font-semibold tabular-nums">{formatRupiah(expense.amount)}</TableCell>
                      <TableCell className="py-3">
                        <StatusPill label={statusInfo.label} className={statusInfo.className} />
                      </TableCell>
                      <TableCell className="py-3 pr-5">
                        <div className="flex items-center justify-end gap-1">
                          <IconAction icon={Eye} label={`Detail ${expense.description}`} tooltip="Detail" onClick={() => void openDetail(expense)} />
                          {isDraft && canUpdate && <IconAction icon={Pencil} label={`Edit ${expense.description}`} tooltip="Edit draft" onClick={() => setForm((current) => ({ open: true, expense, session: current.session + 1 }))} />}
                          {isDraft && canPost && <IconAction icon={Send} label={`Posting ${expense.description}`} tooltip="Posting" onClick={() => openAction("post", expense)} />}
                          {isDraft && canDelete && <IconAction icon={Ban} label={`Batalkan ${expense.description}`} tooltip="Batalkan draft" tone="danger" onClick={() => openAction("cancel", expense)} />}
                          {expense.status === "POSTED" && canPost && <IconAction icon={Undo2} label={`Balik ${expense.description}`} tooltip="Balik (koreksi)" tone="danger" onClick={() => openAction("reverse", expense)} />}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </table>
          </div>
        </ListBody>

        {list.status === "success" && meta && meta.total > 0 && (
          <DataTablePagination
            meta={meta}
            itemLabel="pengeluaran"
            disabled={list.isFetching}
            onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : null })}
            onPerPageChange={(nextPerPage) => updateParams({ per_page: nextPerPage === DEFAULT_PER_PAGE ? null : String(nextPerPage) })}
            className="border-t border-border px-4 py-3.5 sm:px-5"
          />
        )}
      </section>

      {form.open && (
        <ExpenseFormDialog
          key={form.session}
          open
          onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
          expense={form.expense}
          categories={categories.data ?? []}
          accounts={accounts}
          canPost={canPost}
          onSaved={(saved) => {
            setForm((current) => ({ ...current, open: false }))
            setHighlightedId(saved.id)
            list.reload()
          }}
        />
      )}

      {action?.kind === "post" && (
        <ConfirmDialog
          key={`post-${actionSession}`}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Posting pengeluaran?"
          description={`${action.expense.description} sebesar ${formatRupiah(action.expense.amount)} akan dibuatkan jurnal dan masuk laporan. Setelah diposting tidak bisa diubah, hanya bisa dibalik.`}
          confirmLabel="Ya, posting"
          onConfirm={() => runAction(() => financeRecordsService.expenses.post(action.expense.id), "Pengeluaran diposting")}
        />
      )}
      {action?.kind === "cancel" && (
        <ConfirmDialog
          key={`cancel-${actionSession}`}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Batalkan draft?"
          description={`Draft "${action.expense.description}" ditandai dibatalkan dan tidak bisa diposting. Datanya tetap tersimpan.`}
          confirmLabel="Ya, batalkan"
          tone="danger"
          onConfirm={() => runAction(() => financeRecordsService.expenses.cancel(action.expense.id), "Draft dibatalkan")}
        />
      )}
      {action?.kind === "reverse" && (
        <ReasonDialog
          key={`reverse-${actionSession}`}
          open
          onOpenChange={(open) => !open && setAction(null)}
          title="Balik pengeluaran?"
          description={`Jurnal pembalik dibuat untuk ${action.expense.expense_number ?? action.expense.description} (${formatRupiah(action.expense.amount)}). Jurnal asli tetap tersimpan sebagai histori.`}
          confirmLabel="Balik pengeluaran"
          onConfirm={(reason) => runAction(() => financeRecordsService.expenses.reverse(action.expense.id, reason), "Pengeluaran dibalik")}
        />
      )}

      <Sheet open={detail !== null} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
          {detail && (
            <>
              <SheetHeader>
                <SheetTitle>{detail.description}</SheetTitle>
                <SheetDescription>
                  {detail.expense_number ?? "Draft"} · {formatCalendarDate(detail.expense_date)}
                </SheetDescription>
              </SheetHeader>
              <div className="space-y-5 px-4 pb-6">
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <Fact label="Status">
                    <StatusPill label={expenseStatuses[detail.status].label} className={expenseStatuses[detail.status].className} />
                  </Fact>
                  <Fact label="Nominal">{formatRupiah(detail.amount)}</Fact>
                  <Fact label="Kategori">{detail.category?.name ?? "—"}</Fact>
                  <Fact label="Jenis">{transactionTypeDefinition(detail.transaction_type).label}</Fact>
                  <Fact label="Akun">{detail.account ? `${detail.account.code} ${detail.account.name}` : "—"}</Fact>
                  <Fact label="Dibayar dari">{detail.payment_account ? `${detail.payment_account.code} ${detail.payment_account.name}` : "—"}</Fact>
                  <Fact label="Vendor">{detail.vendor_name ?? "—"}</Fact>
                  <Fact label="Referensi">{detail.reference ?? "—"}</Fact>
                </dl>
                {detail.reversal_reason && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Dibalik: {detail.reversal_reason}{detail.reversal_journal && ` (${detail.reversal_journal.journal_number})`}</p>}
                {detail.journal?.lines ? (
                  <div>
                    <p className="mb-2 text-sm font-semibold">Jurnal {detail.journal.journal_number}</p>
                    <JournalLinesTable lines={detail.journal.lines} />
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Belum ada jurnal. Jurnal dibuat saat pengeluaran diposting.</p>
                )}
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate font-medium text-foreground">{children}</dd>
    </div>
  )
}

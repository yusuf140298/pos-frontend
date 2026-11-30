import { useCallback, useId, useState } from "react"
import { BookOpen, Loader2, RefreshCw } from "lucide-react"

import { DataTablePagination } from "@/components/shared/data-table-pagination"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAccounts } from "@/features/finance/hooks/use-accounts"
import { accountTypeLabels, describeFinanceError, sourceLabel } from "@/features/finance/lib/finance-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { formatCalendarDate } from "@/lib/format"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import type { Account, AccountType, FinancePeriodQuery } from "@/types/finance"

const DEFAULT_PER_PAGE = 50
const accountTypeOrder: AccountType[] = ["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"]

/**
 * General ledger of one account (GET /financial/reports/general-ledger): POSTED lines of the
 * period with the server's running balance, which stays correct on every page.
 */
export function GeneralLedger({ period, accountId, onAccountChange }: { period: FinancePeriodQuery; accountId: number | null; onAccountChange: (accountId: number | null) => void }) {
  const selectId = useId()
  const accounts = useAccounts()
  const groups = accountTypeOrder.map((type) => ({ type, items: accounts.items.filter((account) => account.account_type === type) })).filter((group) => group.items.length > 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 print:hidden">
        <div className="min-w-0 flex-1 space-y-1.5 sm:max-w-md">
          <label htmlFor={selectId} className="text-xs font-medium text-muted-foreground">
            Akun
          </label>
          <Select value={accountId ? String(accountId) : ""} onValueChange={(value) => onAccountChange(Number(value) || null)} disabled={accounts.status !== "success"}>
            <SelectTrigger id={selectId} className="h-10 w-full rounded-xl">
              <SelectValue placeholder={accounts.status === "loading" ? "Memuat akun…" : accounts.status === "forbidden" ? "Tidak ada akses bagan akun" : "Pilih akun"} />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <div key={group.type}>
                  <p className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{accountTypeLabels[group.type]}</p>
                  {group.items.map((account: Account) => (
                    <SelectItem key={account.id} value={String(account.id)}>
                      <span className="font-mono text-xs text-muted-foreground">{account.code}</span> {account.name}
                      {!account.is_active && <span className="text-xs text-amber-700"> · nonaktif</span>}
                    </SelectItem>
                  ))}
                </div>
              ))}
            </SelectContent>
          </Select>
        </div>
        {accounts.status === "forbidden" && <p className="text-xs text-muted-foreground">Daftar akun butuh izin Bagan Akun › Lihat.</p>}
      </div>

      {accountId === null ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center text-sm text-muted-foreground">
          <BookOpen className="size-6 text-stone-300" aria-hidden="true" />
          Pilih akun untuk melihat buku besarnya.
        </div>
      ) : (
        <LedgerResult key={`${accountId}-${JSON.stringify(period)}`} period={period} accountId={accountId} />
      )}
    </div>
  )
}

function LedgerResult({ period, accountId }: { period: FinancePeriodQuery; accountId: number }) {
  const [page, setPage] = useState(1)
  const [perPage, setPerPage] = useState(DEFAULT_PER_PAGE)
  const periodKey = JSON.stringify(period)
  const load = useCallback((signal: AbortSignal) => financeRecordsService.reports.generalLedger(JSON.parse(periodKey) as FinancePeriodQuery, accountId, page, perPage, signal), [periodKey, accountId, page, perPage])
  const { status, data, error, reload } = useApiResource(load)

  if (status === "loading" && !data) {
    return (
      <p className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Menyusun buku besar…
      </p>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {describeFinanceError(error, "Buku besar tidak dapat dimuat.")}
        <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg" onClick={() => void reload().catch(() => undefined)}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Coba lagi
        </Button>
      </div>
    )
  }

  const { report, meta } = data
  const side = report.account.normal_balance === "DEBIT" ? "debit" : "kredit"

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="space-y-3 border-b border-border p-5">
        <div>
          <h3 className="text-base font-semibold">
            <span className="font-mono text-sm text-muted-foreground">{report.account.code}</span> {report.account.name}
          </h3>
          <p className="text-xs text-muted-foreground">
            {formatCalendarDate(report.period.from)} – {formatCalendarDate(report.period.to)} · saldo normal {side}, saldo positif berarti saldo {side}
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Figure label="Saldo awal" value={report.opening_balance} />
          <Figure label="Total debit" value={report.total_debit} />
          <Figure label="Total kredit" value={report.total_credit} />
          <Figure label="Saldo akhir" value={report.closing_balance} strong />
        </dl>
      </div>

      {report.lines.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">Tidak ada jurnal yang diposting ke akun ini pada periode tersebut.</p>
      ) : (
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full min-w-225 text-sm">
            <thead>
              <tr className="bg-stone-50 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                <th className="h-10 px-3 pl-5 text-left">Tanggal</th>
                <th className="h-10 px-3 text-left">No. jurnal</th>
                <th className="h-10 px-3 text-left">Keterangan</th>
                <th className="h-10 px-3 text-right">Debit</th>
                <th className="h-10 px-3 text-right">Kredit</th>
                <th className="h-10 px-3 pr-5 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {meta.current_page === 1 && (
                <tr className="bg-stone-50/50 text-muted-foreground">
                  <td className="px-3 py-2 pl-5" colSpan={5}>
                    Saldo awal
                  </td>
                  <td className="px-3 py-2 pr-5 text-right font-medium tabular-nums">{formatRupiah(report.opening_balance)}</td>
                </tr>
              )}
              {report.lines.map((line) => (
                <tr key={line.line_id}>
                  <td className="px-3 py-2.5 pl-5 whitespace-nowrap">{formatCalendarDate(line.journal_date)}</td>
                  <td className="px-3 py-2.5 font-mono text-xs whitespace-nowrap">{line.journal_number}</td>
                  <td className="max-w-0 px-3 py-2.5">
                    <p className="truncate" title={line.description ?? undefined}>
                      {line.description ?? "—"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {sourceLabel(line.source_type)}
                      {line.reference && ` · ${line.reference}`}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{line.debit > 0 ? formatRupiah(line.debit) : "—"}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{line.credit > 0 ? formatRupiah(line.credit) : "—"}</td>
                  <td className={cn("px-3 py-2.5 pr-5 text-right font-semibold tabular-nums", line.balance < 0 && "text-red-700")}>{formatRupiah(line.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {meta.total > 0 && (
        <DataTablePagination
          meta={meta}
          itemLabel="baris"
          disabled={status === "loading"}
          onPageChange={setPage}
          onPerPageChange={(next) => {
            setPerPage(next)
            setPage(1)
          }}
          className="border-t border-border px-4 py-3.5 sm:px-5 print:hidden"
        />
      )}
    </div>
  )
}

function Figure({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cn("rounded-xl border px-3 py-2", strong ? "border-brand/30 bg-brand-light/40" : "border-border")}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold tabular-nums", value < 0 && "text-red-700")}>{formatRupiah(value)}</dd>
    </div>
  )
}

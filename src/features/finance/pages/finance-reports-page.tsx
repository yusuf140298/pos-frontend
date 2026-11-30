import { useCallback, type ReactNode } from "react"
import { CheckCircle2, CircleAlert, Loader2, Printer, RefreshCw } from "lucide-react"
import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GeneralLedger } from "@/features/finance/components/general-ledger"
import { describeFinanceError, subtypeLabels } from "@/features/finance/lib/finance-labels"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatCalendarDate } from "@/lib/format"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import type { BalanceSheetReport, CashFlowReport, FinancePeriodQuery, ProfitAndLossReport, ReportSection, TrialBalanceReport } from "@/types/finance"

const tabs = [
  { value: "profit-loss", label: "Laba rugi" },
  { value: "balance-sheet", label: "Neraca" },
  { value: "cash-flow", label: "Arus kas" },
  { value: "trial-balance", label: "Neraca saldo" },
  { value: "general-ledger", label: "Buku besar" },
] as const

type Tab = (typeof tabs)[number]["value"]

const currentMonth = () => {
  const now = new Date()

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
}

const activityLabels: Record<string, string> = { OPERATING: "Aktivitas operasi", INVESTING: "Aktivitas investasi", FINANCING: "Aktivitas pendanaan" }

/** Financial statements from POSTED journals, for a month or a custom date range. */
export default function FinanceReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParameter = searchParams.get("tab")
  const tab: Tab = tabs.some((item) => item.value === tabParameter) ? (tabParameter as Tab) : "profit-loss"
  const month = /^\d{4}-\d{2}$/.test(searchParams.get("month") ?? "") ? (searchParams.get("month") as string) : null
  const from = searchParams.get("from")
  const to = searchParams.get("to")
  const isRange = Boolean(from && to)
  const period: FinancePeriodQuery = isRange ? { start_date: from as string, end_date: to as string } : { month: month ?? currentMonth() }

  const setParams = (changes: Record<string, string | null>) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)

        for (const [key, value] of Object.entries(changes)) {
          if (value) {
            next.set(key, value)
          } else {
            next.delete(key)
          }
        }

        return next
      },
      { replace: true },
    )

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Keuangan"
        title="Laporan Keuangan"
        description="Disusun dari jurnal yang sudah diposting (basis akrual). Pengeluaran draft tidak dihitung."
        actions={
          <Button variant="outline" onClick={() => window.print()} className="h-10 gap-2 rounded-xl px-4 print:hidden">
            <Printer className="size-4" aria-hidden="true" />
            Cetak
          </Button>
        }
      />

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-card p-4 print:hidden">
        <div className="space-y-1.5">
          <label htmlFor="report-month" className="text-xs font-medium text-muted-foreground">
            Bulan
          </label>
          <Input id="report-month" type="month" value={isRange ? "" : (month ?? currentMonth())} onChange={(event) => setParams({ month: event.target.value || null, from: null, to: null })} className="h-10 w-44 rounded-xl" />
        </div>
        <span className="pb-2.5 text-sm text-muted-foreground">atau</span>
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted-foreground">Rentang tanggal</span>
          <div className="flex items-center gap-2">
            <Input type="date" value={from ?? ""} onChange={(event) => setParams({ from: event.target.value || null })} aria-label="Dari tanggal" className="h-10 w-40 rounded-xl" />
            <span aria-hidden="true">–</span>
            <Input type="date" value={to ?? ""} min={from ?? undefined} onChange={(event) => setParams({ to: event.target.value || null })} aria-label="Sampai tanggal" className="h-10 w-40 rounded-xl" />
          </div>
        </div>
        {(from || to) && (
          <Button variant="ghost" onClick={() => setParams({ from: null, to: null })} className="h-10 rounded-xl text-muted-foreground">
            Pakai bulan
          </Button>
        )}
      </div>

      <Tabs value={tab} onValueChange={(value) => setParams({ tab: value === "profit-loss" ? null : value })} className="gap-5">
        <TabsList className="h-auto! w-fit flex-wrap rounded-xl border border-border bg-card p-1 print:hidden">
          {tabs.map((item) => (
            <TabsTrigger key={item.value} value={item.value} className="h-9 rounded-lg px-4 data-active:bg-brand-light data-active:text-brand-dark">
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="profit-loss">
          <ReportLoader load={financeRecordsService.reports.profitAndLoss} period={period} render={(report) => <ProfitAndLoss report={report} />} />
        </TabsContent>
        <TabsContent value="balance-sheet">
          <ReportLoader load={financeRecordsService.reports.balanceSheet} period={period} render={(report) => <BalanceSheet report={report} />} />
        </TabsContent>
        <TabsContent value="cash-flow">
          <ReportLoader load={financeRecordsService.reports.cashFlow} period={period} render={(report) => <CashFlow report={report} />} />
        </TabsContent>
        <TabsContent value="trial-balance">
          <ReportLoader load={financeRecordsService.reports.trialBalance} period={period} render={(report) => <TrialBalance report={report} />} />
        </TabsContent>
        <TabsContent value="general-ledger">
          <GeneralLedger period={period} accountId={Number(searchParams.get("account")) || null} onAccountChange={(accountId) => setParams({ account: accountId ? String(accountId) : null })} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function ReportLoader<T>({ load, period, render }: { load: (period: FinancePeriodQuery, signal?: AbortSignal) => Promise<T>; period: FinancePeriodQuery; render: (report: T) => ReactNode }) {
  const key = JSON.stringify(period)
  const loader = useCallback((signal: AbortSignal) => load(JSON.parse(key) as FinancePeriodQuery, signal), [load, key])
  const { status, data, error, reload } = useApiResource(loader)

  if (status === "loading" && !data) {
    return (
      <p className="flex items-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Menyusun laporan…
      </p>
    )
  }

  if (!data) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        {describeFinanceError(error, "Laporan tidak dapat dimuat.")}
        <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg" onClick={() => void reload().catch(() => undefined)}>
          <RefreshCw className="size-3.5" aria-hidden="true" />
          Coba lagi
        </Button>
      </div>
    )
  }

  return <div className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">{render(data)}</div>
}

function Validation({ balanced, difference, label }: { balanced: boolean; difference: number; label: string }) {
  return balanced ? (
    <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
      <CheckCircle2 className="size-4" aria-hidden="true" />
      {label} seimbang.
    </p>
  ) : (
    <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-800">
      <CircleAlert className="size-4" aria-hidden="true" />
      {label} tidak seimbang, selisih {formatRupiah(difference)}. Periksa jurnal yang tercatat.
    </p>
  )
}

function Period({ from, to }: { from: string; to: string }) {
  return (
    <p className="text-sm text-muted-foreground">
      Periode {formatCalendarDate(from)} – {formatCalendarDate(to)}
    </p>
  )
}

/** A section with its accounts; `negative` shows contra amounts (discounts, returns) as deductions. */
function Section({ title, section, negative = false }: { title: string; section: ReportSection; negative?: boolean }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between gap-3 text-sm font-semibold">
        <span>{title}</span>
        <span className="tabular-nums">{negative && section.total !== 0 ? `(${formatRupiah(section.total)})` : formatRupiah(section.total)}</span>
      </div>
      {section.accounts.map((account) => (
        <div key={`${account.code}-${account.name}`} className="flex justify-between gap-3 pl-4 text-sm text-muted-foreground">
          <span>
            <span className="font-mono text-xs">{account.code}</span> {account.name}
          </span>
          <span className="tabular-nums">{formatRupiah(account.amount)}</span>
        </div>
      ))}
    </div>
  )
}

function Total({ label, value, strong = false }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-3 border-t border-border pt-2", strong ? "text-base font-bold" : "text-sm font-semibold")}>
      <span>{label}</span>
      <span className={cn("tabular-nums", value < 0 && "text-red-600")}>{formatRupiah(value)}</span>
    </div>
  )
}

function ProfitAndLoss({ report }: { report: ProfitAndLossReport }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Period from={report.period.from} to={report.period.to} />
      {report.warnings.missing_cost && (
        <p className="flex gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {report.warnings.lines} penjualan ({formatRupiah(report.warnings.sales_amount)}) belum punya HPP, sehingga laba kotor terlalu besar.
        </p>
      )}
      <Section title="Penjualan" section={report.sales} />
      <Section title="Diskon penjualan" section={report.discounts} negative />
      <Section title="Retur penjualan" section={report.returns} negative />
      <Total label="Pendapatan bersih" value={report.net_revenue} />
      <Section title="Harga pokok penjualan" section={report.cost_of_goods_sold} negative />
      <Total label="Laba kotor" value={report.gross_profit} />
      <Section title="Pendapatan lainnya" section={report.other_income} />
      <Section title="Beban operasional" section={report.operating_expenses} negative />
      <Section title="Beban lainnya" section={report.other_expenses} negative />
      <Total label="Laba bersih" value={report.net_profit} strong />
    </div>
  )
}

function BalanceSheet({ report }: { report: BalanceSheetReport }) {
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">Posisi per {formatCalendarDate(report.as_of)}</p>
      <Validation balanced={report.validation.balanced} difference={report.validation.difference} label="Neraca (aset = kewajiban + ekuitas)" />
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <Section title="Aset" section={report.assets} />
          <Total label="Total aset" value={report.total_assets} strong />
        </div>
        <div className="space-y-4">
          <Section title="Kewajiban" section={report.liabilities} />
          <Section title="Ekuitas" section={report.equity} />
          <div className="flex justify-between gap-3 pl-4 text-sm text-muted-foreground">
            <span>Laba tahun berjalan</span>
            <span className="tabular-nums">{formatRupiah(report.equity.current_earnings)}</span>
          </div>
          <Total label="Total kewajiban + ekuitas" value={report.total_liabilities_and_equity} strong />
        </div>
      </div>
    </div>
  )
}

function CashFlow({ report }: { report: CashFlowReport }) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Period from={report.period.from} to={report.period.to} />
      <Validation balanced={report.validation.balanced} difference={report.validation.difference} label="Arus kas" />
      <div className="flex justify-between gap-3 text-sm font-semibold">
        <span>Kas awal periode</span>
        <span className="tabular-nums">{formatRupiah(report.opening_cash)}</span>
      </div>
      {Object.entries(report.activities).map(([activity, flow]) => (
        <div key={activity} className="space-y-1 rounded-xl border border-border p-3">
          <p className="text-sm font-semibold">{activityLabels[activity] ?? activity}</p>
          {flow.by_account_group.map((group) => (
            <div key={group.subtype} className="flex justify-between gap-3 pl-3 text-sm text-muted-foreground">
              <span>{subtypeLabels[group.subtype] ?? group.subtype}</span>
              <span className="tabular-nums">
                +{formatRupiah(group.inflows)} / −{formatRupiah(group.outflows)}
              </span>
            </div>
          ))}
          <Total label="Kas bersih" value={flow.net} />
        </div>
      ))}
      <Total label="Kenaikan (penurunan) kas" value={report.net_change} />
      <Total label="Kas akhir periode" value={report.closing_cash} strong />
    </div>
  )
}

function TrialBalance({ report }: { report: TrialBalanceReport }) {
  const columns = [
    ["opening_debit", "Saldo awal D"],
    ["opening_credit", "Saldo awal K"],
    ["debit", "Mutasi D"],
    ["credit", "Mutasi K"],
    ["closing_debit", "Saldo akhir D"],
    ["closing_credit", "Saldo akhir K"],
  ] as const

  return (
    <div className="space-y-4">
      <Period from={report.period.from} to={report.period.to} />
      <Validation balanced={report.validation.balanced} difference={report.validation.difference} label="Neraca saldo" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr className="border-b border-border">
              <th className="py-2 text-left font-medium">Akun</th>
              {columns.map(([key, label]) => (
                <th key={key} className="py-2 text-right font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border tabular-nums">
            {report.accounts.map((account) => (
              <tr key={account.account_id}>
                <td className="py-1.5">
                  <span className="font-mono text-xs text-muted-foreground">{account.code}</span> {account.name}
                </td>
                {columns.map(([key]) => (
                  <td key={key} className="py-1.5 text-right">
                    {account[key] ? formatRupiah(account[key]) : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot className="font-semibold tabular-nums">
            <tr className="border-t-2 border-border">
              <td className="py-2">Total</td>
              {columns.map(([key]) => (
                <td key={key} className="py-2 text-right">
                  {formatRupiah(report.totals[key])}
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  )
}

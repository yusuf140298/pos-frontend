import { useState, type ReactNode } from "react"
import { CalendarRange, Download, Loader2, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { parseDecimalInput, toCalendarDate } from "@/features/inventory-reports/lib/report-params"
import { cn } from "@/lib/utils"
import { inventoryReportService } from "@/services/inventory-report.service"
import { asApiError } from "@/types/api"
import type { ExportableReport, StockReportFilters, TransactionReportFilters } from "@/types/inventory-report"

/** A filter with its label above the control, sized for the toolbar grid. */
export function ReportField({ id, label, hint, className, children }: { id?: string; label: string; hint?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function ReportSelect({ id, value, onChange, children }: { id: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="h-9 w-full min-w-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>{children}</SelectContent>
    </Select>
  )
}

interface DecimalFilterInputProps {
  id?: string
  value: string | null
  onCommit: (value: string | null) => void
  placeholder?: string
  label?: string
  invalid?: boolean
  className?: string
}

/**
 * A decimal filter applied on blur or Enter, so the report is not refetched on every key.
 * Remount it with `key={value}` to show a value changed elsewhere (e.g. "Hapus filter").
 */
export function DecimalFilterInput({ id, value, onCommit, placeholder, label, invalid = false, className }: DecimalFilterInputProps) {
  const [text, setText] = useState(() => (value ?? "").replace(".", ","))

  const commit = () => {
    const parsed = parseDecimalInput(text)

    if (parsed === undefined) {
      setText((value ?? "").replace(".", ","))
      toast.error("Angka tidak valid", { id: "report-decimal-invalid", description: "Isi angka 0 atau lebih, maksimal 2 angka di belakang koma." })

      return
    }

    if (parsed !== value) {
      onCommit(parsed)
    }
  }

  return (
    <Input
      id={id}
      inputMode="decimal"
      autoComplete="off"
      value={text}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={invalid || undefined}
      onChange={(event) => setText(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault()
          commit()
        }
      }}
      className={cn("h-9 rounded-lg tabular-nums", className)}
    />
  )
}

interface PeriodFilterProps {
  startDate: string | null
  /** As in the URL, also when it is before the start date (then not applied). */
  rawEndDate: string | null
  onChange: (changes: { from?: string | null; to?: string | null }) => void
}

function presetRanges(): Array<{ label: string; from: string; to: string }> {
  const today = new Date()
  const weekAgo = new Date(today)
  weekAgo.setDate(today.getDate() - 6)
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const lastMonthStart = new Date(today.getFullYear(), today.getMonth() - 1, 1)
  const lastMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0)

  return [
    { label: "Hari ini", from: toCalendarDate(today), to: toCalendarDate(today) },
    { label: "7 hari", from: toCalendarDate(weekAgo), to: toCalendarDate(today) },
    { label: "Bulan ini", from: toCalendarDate(monthStart), to: toCalendarDate(today) },
    { label: "Bulan lalu", from: toCalendarDate(lastMonthStart), to: toCalendarDate(lastMonthEnd) },
  ]
}

/** Date range with quick presets. Whole days in the backend's business time zone. */
export function PeriodFilter({ startDate, rawEndDate, onChange }: PeriodFilterProps) {
  const isReversed = startDate !== null && rawEndDate !== null && rawEndDate < startDate
  const presets = presetRanges()

  return (
    <div className="flex min-w-0 flex-col gap-1.5" role="group" aria-label="Periode transaksi">
      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <CalendarRange className="size-3.5" aria-hidden="true" />
        Periode
      </span>
      <div className="flex flex-col gap-2 @2xl/toolbar:flex-row @2xl/toolbar:items-center">
        <div className="flex min-w-0 items-center gap-2">
          <Input
            type="date"
            value={startDate ?? ""}
            max={rawEndDate ?? undefined}
            onChange={(event) => onChange({ from: event.target.value || null })}
            aria-label="Dari tanggal"
            className="h-9 min-w-0 flex-1 rounded-lg @2xl/toolbar:w-40 @2xl/toolbar:flex-none"
          />
          <span aria-hidden="true" className="text-muted-foreground">
            –
          </span>
          <Input
            type="date"
            value={rawEndDate ?? ""}
            min={startDate ?? undefined}
            onChange={(event) => onChange({ to: event.target.value || null })}
            aria-label="Sampai tanggal"
            aria-invalid={isReversed || undefined}
            className="h-9 min-w-0 flex-1 rounded-lg @2xl/toolbar:w-40 @2xl/toolbar:flex-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Pilihan periode cepat">
          {presets.map((preset) => {
            const isActive = startDate === preset.from && rawEndDate === preset.to

            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange({ from: preset.from, to: preset.to })}
                className={cn(
                  "h-8 rounded-full px-3 text-xs font-medium ring-1 transition-colors outline-none ring-inset focus-visible:ring-2 focus-visible:ring-ring",
                  isActive ? "bg-brand-light text-brand-dark ring-brand-soft" : "bg-card text-muted-foreground ring-border hover:bg-muted hover:text-foreground",
                )}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </div>
      {isReversed && <p className="text-xs text-red-600">Tanggal akhir lebih awal dari tanggal awal, sehingga belum diterapkan.</p>}
    </div>
  )
}

export function ResetFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" onClick={onClick} className="h-9 gap-1.5 rounded-lg px-3 text-muted-foreground animate-in fade-in-0 duration-150">
      <X className="size-3.5" aria-hidden="true" />
      Hapus filter
    </Button>
  )
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = filename
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000)
}

function describeExportError(error: unknown): string {
  const apiError = asApiError(error)

  if (apiError.status === 403) {
    return "Akun Anda tidak memiliki izin untuk mengekspor laporan."
  }

  if (apiError.status === 422) {
    return "Filter laporan tidak valid. Periksa kembali tanggal dan angka yang diisi."
  }

  if (apiError.status === null) {
    return "Server tidak merespons. Coba lagi beberapa saat lagi."
  }

  return "Terjadi kesalahan saat menyiapkan file. Coba lagi."
}

interface ReportExportButtonProps {
  report: ExportableReport
  filters: StockReportFilters | TransactionReportFilters
  /** Number of matching rows; nothing to export when 0. */
  total: number | undefined
}

/** Downloads the filtered report as CSV. Only rendered with inventory_reports.export. */
export function ReportExportButton({ report, filters, total }: ReportExportButtonProps) {
  const { can } = useAuth()
  const [isExporting, setIsExporting] = useState(false)

  if (!can("inventory_reports.export")) {
    return null
  }

  const exportReport = async () => {
    setIsExporting(true)

    try {
      const file = await inventoryReportService.export(report, filters)
      triggerDownload(file.blob, file.filename)
      toast.success("Laporan diunduh", { description: `${file.filename} · ${total ?? 0} baris sesuai filter.` })
    } catch (error) {
      toast.error("Ekspor gagal", { description: describeExportError(error) })
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <Button
      variant="outline"
      onClick={() => void exportReport()}
      disabled={isExporting || total === 0}
      title={total === 0 ? "Tidak ada data untuk diekspor" : "Unduh semua baris sesuai filter dalam format CSV"}
      className="h-9 shrink-0 gap-2 rounded-lg px-3.5"
    >
      {isExporting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
      {isExporting ? "Menyiapkan…" : "Ekspor CSV"}
    </Button>
  )
}

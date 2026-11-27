import { useState } from "react"
import { CircleAlert, Landmark, Loader2, Plus, Save, Send, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { AccountSelect, FieldError, FieldLabel } from "@/features/finance/components/finance-ui"
import type { AccountsState } from "@/features/finance/hooks/use-accounts"
import { describeFinanceError } from "@/features/finance/lib/finance-labels"
import { formatRupiah, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import type { JournalEntry } from "@/types/finance"

const today = () => {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

const amountOf = (value: string) => Number(rupiahInputToDecimal(value || "0")) || 0

interface LineDraft {
  key: number
  accountId: number | null
  debit: string
  credit: string
  description: string
}

let lineKey = 0
const newLine = (): LineDraft => ({ key: ++lineKey, accountId: null, debit: "", credit: "", description: "" })

interface ManualJournalDialogProps {
  accounts: AccountsState
  canPost: boolean
  onClose: () => void
  onSaved: (journal: JournalEntry) => void
}

/**
 * A manual journal (adjustments, opening balances, owner capital). Each line is either debit or
 * credit; totals must match before it can be saved. Saved as a draft, optionally posted at once.
 */
export function ManualJournalDialog({ accounts, canPost, onClose, onSaved }: ManualJournalDialogProps) {
  const [date, setDate] = useState(today())
  const [description, setDescription] = useState("")
  const [reference, setReference] = useState("")
  const [lines, setLines] = useState<LineDraft[]>(() => [newLine(), newLine()])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"save" | "post" | null>(null)

  const totalDebit = lines.reduce((sum, line) => sum + amountOf(line.debit), 0)
  const totalCredit = lines.reduce((sum, line) => sum + amountOf(line.credit), 0)
  const difference = Math.round((totalDebit - totalCredit) * 100) / 100
  const isBalanced = totalDebit > 0 && difference === 0
  const setLine = (key: number, changes: Partial<LineDraft>) => setLines((current) => current.map((line) => (line.key === key ? { ...line, ...changes } : line)))

  const submit = async (andPost: boolean) => {
    const filled = lines.filter((line) => line.accountId && (amountOf(line.debit) > 0 || amountOf(line.credit) > 0))

    if (description.trim() === "") {
      setError("Isi keterangan jurnal.")

      return
    }

    if (filled.length < 2 || !isBalanced) {
      setError("Jurnal butuh minimal 2 baris berisi akun, dan total debit harus sama dengan total kredit.")

      return
    }

    setBusy(andPost ? "post" : "save")
    setError(null)

    try {
      let journal = await financeRecordsService.journals.create({
        journal_date: date,
        description: description.trim(),
        reference: reference.trim() || null,
        lines: filled.map((line) => ({
          account_id: line.accountId as number,
          debit: amountOf(line.debit) > 0 ? rupiahInputToDecimal(line.debit) : null,
          credit: amountOf(line.credit) > 0 ? rupiahInputToDecimal(line.credit) : null,
          description: line.description.trim() || null,
        })),
      })

      if (andPost) {
        journal = await financeRecordsService.journals.post(journal.id)
      }

      toast.success(andPost ? "Jurnal diposting" : "Draft jurnal disimpan", { description: journal.journal_number })
      onSaved(journal)
    } catch (saveError) {
      setError(describeFinanceError(saveError, "Jurnal gagal disimpan."))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && busy === null && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-4xl" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Jurnal manual</DialogTitle>
          <DialogDescription>Untuk penyesuaian, saldo awal, atau setoran modal. Isi tiap baris di kolom debit atau kredit saja.</DialogDescription>
        </DialogHeader>
        {error && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[170px_minmax(0,1fr)_200px]">
          <div className="space-y-1.5">
            <FieldLabel htmlFor="journal-date" required>
              Tanggal
            </FieldLabel>
            <Input id="journal-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="journal-description" required>
              Keterangan
            </FieldLabel>
            <Input id="journal-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} placeholder="Mis. Setoran modal awal" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="journal-reference">Referensi</FieldLabel>
            <Input id="journal-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} placeholder="Opsional" className="h-11 rounded-xl" />
          </div>
        </div>

        <div className="space-y-2">
          <div className="hidden grid-cols-[minmax(0,1fr)_150px_150px_minmax(0,0.8fr)_40px] gap-2 px-1 text-xs font-medium text-muted-foreground md:grid">
            <span>Akun</span>
            <span className="text-right">Debit</span>
            <span className="text-right">Kredit</span>
            <span>Keterangan baris</span>
            <span />
          </div>
          {lines.map((line) => (
            <div key={line.key} className="grid gap-2 rounded-xl border border-border p-2 md:grid-cols-[minmax(0,1fr)_150px_150px_minmax(0,0.8fr)_40px] md:border-0 md:p-0">
              <AccountSelect value={line.accountId} onChange={(accountId) => setLine(line.key, { accountId })} accounts={accounts} />
              <Input value={line.debit} onChange={(event) => setLine(line.key, { debit: formatRupiahInput(event.target.value), credit: "" })} inputMode="decimal" placeholder="Debit" aria-label="Debit" className="h-11 rounded-xl text-right tabular-nums" />
              <Input value={line.credit} onChange={(event) => setLine(line.key, { credit: formatRupiahInput(event.target.value), debit: "" })} inputMode="decimal" placeholder="Kredit" aria-label="Kredit" className="h-11 rounded-xl text-right tabular-nums" />
              <Input value={line.description} onChange={(event) => setLine(line.key, { description: event.target.value })} maxLength={255} placeholder="Opsional" aria-label="Keterangan baris" className="h-11 rounded-xl" />
              <Button type="button" variant="ghost" size="icon" aria-label="Hapus baris" disabled={lines.length <= 2} onClick={() => setLines((current) => current.filter((item) => item.key !== line.key))} className="size-11 rounded-xl text-stone-500 hover:bg-red-50 hover:text-red-600">
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button type="button" variant="outline" disabled={lines.length >= 100} onClick={() => setLines((current) => [...current, newLine()])} className="h-9 gap-1.5 rounded-lg px-3">
            <Plus className="size-3.5" aria-hidden="true" />
            Tambah baris
          </Button>
        </div>

        <div className={cn("flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3 text-sm", isBalanced ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")} aria-live="polite">
          <span>
            Debit <strong className="tabular-nums">{formatRupiah(totalDebit)}</strong> · Kredit <strong className="tabular-nums">{formatRupiah(totalCredit)}</strong>
          </span>
          <span className="font-semibold">{isBalanced ? "Seimbang" : `Selisih ${formatRupiah(Math.abs(difference))}`}</span>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={busy !== null} onClick={onClose} className="h-10 rounded-xl px-4">
            Batal
          </Button>
          <Button variant="outline" disabled={busy !== null || !isBalanced} onClick={() => void submit(false)} className="h-10 gap-2 rounded-xl px-4">
            {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Simpan draft
          </Button>
          {canPost && (
            <Button disabled={busy !== null || !isBalanced} onClick={() => void submit(true)} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
              {busy === "post" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              Simpan & posting
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Records a QRIS / EDC settlement: the provider's payout moves from the clearing account to the
 * bank, and its fee becomes an expense. The reference makes it idempotent.
 */
export function SettlementDialog({ accounts, onClose, onSaved }: { accounts: AccountsState; onClose: () => void; onSaved: (journal: JournalEntry) => void }) {
  const [method, setMethod] = useState<"QRIS" | "DEBIT">("QRIS")
  const [date, setDate] = useState(today())
  const [gross, setGross] = useState("")
  const [fee, setFee] = useState("")
  const [bankId, setBankId] = useState<number | null>(null)
  const [reference, setReference] = useState("")
  const [notes, setNotes] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const net = amountOf(gross) - amountOf(fee)

  const save = async () => {
    if (!(amountOf(gross) > 0) || reference.trim() === "") {
      setError("Isi nominal settlement dan nomor referensinya.")

      return
    }

    setIsSaving(true)
    setError(null)

    try {
      const journal = await financeRecordsService.settle({
        payment_method: method,
        settlement_date: date,
        gross_amount: rupiahInputToDecimal(gross),
        fee_amount: amountOf(fee) > 0 ? rupiahInputToDecimal(fee) : null,
        bank_account_id: bankId,
        reference: reference.trim(),
        notes: notes.trim() || null,
      })
      toast.success("Settlement dicatat", { description: journal.journal_number })
      onSaved(journal)
    } catch (saveError) {
      setError(describeFinanceError(saveError, "Settlement gagal dicatat."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <Landmark className="size-5" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <DialogTitle>Catat settlement</DialogTitle>
            <DialogDescription>Dana QRIS / EDC yang sudah masuk rekening: saldo clearing dipindah ke bank dan biaya provider dicatat sebagai beban.</DialogDescription>
          </div>
        </DialogHeader>
        {error && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {error}
          </p>
        )}
        <div role="radiogroup" aria-label="Metode" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
          {(["QRIS", "DEBIT"] as const).map((option) => (
            <button key={option} type="button" role="radio" aria-checked={method === option} onClick={() => setMethod(option)} className={cn("h-9 rounded-lg text-sm font-medium transition-all", method === option ? "bg-card shadow-sm" : "text-stone-500")}>
              {option === "QRIS" ? "QRIS" : "Kartu debit (EDC)"}
            </button>
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <FieldLabel htmlFor="settlement-date" required>
              Tanggal dana masuk
            </FieldLabel>
            <Input id="settlement-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="settlement-reference" required>
              Referensi settlement
            </FieldLabel>
            <Input id="settlement-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={80} placeholder="Nomor dari laporan provider" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="settlement-gross" required>
              Nominal transaksi (bruto)
            </FieldLabel>
            <Input id="settlement-gross" value={gross} onChange={(event) => setGross(formatRupiahInput(event.target.value))} inputMode="decimal" placeholder="0" className="h-11 rounded-xl text-right tabular-nums" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="settlement-fee">Biaya provider (MDR)</FieldLabel>
            <Input id="settlement-fee" value={fee} onChange={(event) => setFee(formatRupiahInput(event.target.value))} inputMode="decimal" placeholder="0" className="h-11 rounded-xl text-right tabular-nums" />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel htmlFor="settlement-bank">Masuk ke rekening</FieldLabel>
            <AccountSelect id="settlement-bank" value={bankId} onChange={setBankId} accounts={accounts} subtypes={["CASH_AND_BANK"]} placeholder="Akun bank bawaan" />
            <FieldError message={null} />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel htmlFor="settlement-notes">Catatan</FieldLabel>
            <Textarea id="settlement-notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={255} rows={2} className="resize-none rounded-xl" />
          </div>
        </div>
        <p className="rounded-xl bg-stone-50 px-4 py-3 text-sm">
          Diterima di bank: <strong className="tabular-nums">{formatRupiah(Math.max(net, 0))}</strong>
        </p>
        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose} className="h-10 rounded-xl px-4">
            Batal
          </Button>
          <Button disabled={isSaving} onClick={() => void save()} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand">
            {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Catat settlement
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

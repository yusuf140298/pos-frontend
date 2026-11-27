import { useState } from "react"
import { CircleAlert, Loader2, Receipt, Save, Send } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { AccountSelect, FieldError, FieldLabel } from "@/features/finance/components/finance-ui"
import type { AccountsState } from "@/features/finance/hooks/use-accounts"
import { describeFinanceError, transactionTypeDefinition } from "@/features/finance/lib/finance-labels"
import { decimalToRupiahInput, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { financeRecordsService } from "@/services/finance-records.service"
import { isApiError } from "@/types/api"
import type { Expense, ExpenseCategory, ExpensePayload } from "@/types/finance"

const today = () => {
  const now = new Date()
  const pad = (value: number) => String(value).padStart(2, "0")

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

interface ExpenseFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** A draft to edit, or null to record a new expense. */
  expense: Expense | null
  categories: ExpenseCategory[]
  accounts: AccountsState
  canPost: boolean
  onSaved: (expense: Expense) => void
}

/**
 * Records an expense as a draft (no effect on reports) or saves and posts it at once. The
 * category decides the transaction type and the default account; the payment account is cash /
 * bank (or accounts payable when bought on credit). Render with a new `key` per opening.
 */
export function ExpenseFormDialog({ open, onOpenChange, expense, categories, accounts, canPost, onSaved }: ExpenseFormDialogProps) {
  const [date, setDate] = useState(expense?.expense_date ?? today())
  const [categoryId, setCategoryId] = useState<number | null>(expense?.category?.id ?? null)
  const [accountId, setAccountId] = useState<number | null>(expense?.account?.id ?? null)
  const [paymentAccountId, setPaymentAccountId] = useState<number | null>(expense?.payment_account?.id ?? null)
  const [amount, setAmount] = useState(expense ? decimalToRupiahInput(expense.amount) : "")
  const [description, setDescription] = useState(expense?.description ?? "")
  const [vendor, setVendor] = useState(expense?.vendor_name ?? "")
  const [reference, setReference] = useState(expense?.reference ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [busy, setBusy] = useState<"save" | "post" | null>(null)

  const category = categories.find((item) => item.id === categoryId) ?? null
  const type = category ? transactionTypeDefinition(category.transaction_type) : null
  const activeCategories = categories.filter((item) => item.is_active || item.id === expense?.category?.id)

  const validate = () => {
    const next: Record<string, string> = {}

    if (!date) next.expense_date = "Isi tanggal."
    if (!categoryId) next.expense_category_id = "Pilih kategori."
    if (!paymentAccountId) next.payment_account_id = "Pilih akun pembayaran."
    if (!(Number(rupiahInputToDecimal(amount || "0")) > 0)) next.amount = "Isi nominal lebih dari 0."
    if (description.trim() === "") next.description = "Isi keterangan."

    setErrors(next)

    return Object.keys(next).length === 0
  }

  const submit = async (andPost: boolean) => {
    if (!validate() || !categoryId || !paymentAccountId) {
      return
    }

    setBusy(andPost ? "post" : "save")
    setSubmitError(null)

    const payload: ExpensePayload = {
      expense_date: date,
      expense_category_id: categoryId,
      account_id: accountId,
      payment_account_id: paymentAccountId,
      amount: rupiahInputToDecimal(amount),
      description: description.trim(),
      vendor_name: vendor.trim() || null,
      reference: reference.trim() || null,
    }

    try {
      let saved = expense ? await financeRecordsService.expenses.update(expense.id, payload) : await financeRecordsService.expenses.create(payload)

      if (andPost) {
        saved = await financeRecordsService.expenses.post(saved.id)
      }

      toast.success(andPost ? "Pengeluaran diposting" : "Draft pengeluaran disimpan", { description: `${saved.expense_number ?? ""} ${saved.description}`.trim() })
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([key, messages]) => [key, describeFinanceError({ ...error, errors: { [key]: messages } }, messages[0] ?? "")])))
      }

      setSubmitError(describeFinanceError(error, "Pengeluaran gagal disimpan."))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => busy === null && onOpenChange(next)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <Receipt className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{expense ? "Edit draft pengeluaran" : "Catat pengeluaran"}</DialogTitle>
            <DialogDescription>Draft belum masuk laporan. Setelah diposting, pengeluaran membuat jurnal dan tidak bisa diubah; koreksi dilakukan dengan membaliknya.</DialogDescription>
          </div>
        </DialogHeader>

        {submitError && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {submitError}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-date" required>
              Tanggal
            </FieldLabel>
            <Input id="expense-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="h-11 rounded-xl" />
            <FieldError message={errors.expense_date} />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-amount" required>
              Nominal
            </FieldLabel>
            <div className="relative">
              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                Rp
              </span>
              <Input id="expense-amount" value={amount} onChange={(event) => setAmount(formatRupiahInput(event.target.value))} inputMode="decimal" placeholder="0" className="h-11 rounded-xl pl-10 text-right font-semibold tabular-nums" />
            </div>
            <FieldError message={errors.amount} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel htmlFor="expense-category" required>
              Kategori
            </FieldLabel>
            <Select
              value={categoryId ? String(categoryId) : ""}
              onValueChange={(value) => {
                setCategoryId(Number(value))
                setAccountId(null)
              }}
            >
              <SelectTrigger id="expense-category" className="h-11 w-full rounded-xl">
                <SelectValue placeholder={activeCategories.length === 0 ? "Belum ada kategori. Buat di Kategori Pengeluaran." : "Pilih kategori"} />
              </SelectTrigger>
              <SelectContent>
                {activeCategories.map((item) => (
                  <SelectItem key={item.id} value={String(item.id)}>
                    {item.name} <span className="text-xs text-muted-foreground">· {transactionTypeDefinition(item.transaction_type).label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {type && <p className="text-xs text-muted-foreground">{type.description}</p>}
            <FieldError message={errors.expense_category_id} />
          </div>

          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-account">Dicatat ke akun</FieldLabel>
            <AccountSelect
              id="expense-account"
              value={accountId ?? category?.account_id ?? null}
              onChange={setAccountId}
              accounts={accounts}
              subtypes={type?.debitSubtypes}
              placeholder="Akun bawaan kategori"
              disabled={!category}
            />
            <p className="text-xs text-muted-foreground">Bawaan: akun kategori{category?.account ? ` (${category.account.code} ${category.account.name})` : ""}.</p>
            <FieldError message={errors.account_id} />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-payment" required>
              Dibayar dari
            </FieldLabel>
            <AccountSelect id="expense-payment" value={paymentAccountId} onChange={setPaymentAccountId} accounts={accounts} subtypes={type?.paymentSubtypes ?? ["CASH_AND_BANK", "ACCOUNTS_PAYABLE"]} placeholder="Kas, bank, atau utang usaha" invalid={Boolean(errors.payment_account_id)} />
            <p className="text-xs text-muted-foreground">Pilih utang usaha bila belum dibayar (dibeli kredit).</p>
            <FieldError message={errors.payment_account_id} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <FieldLabel htmlFor="expense-description" required>
              Keterangan
            </FieldLabel>
            <Textarea id="expense-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={2} placeholder="Mis. Tagihan listrik November" className="resize-none rounded-xl" />
            <FieldError message={errors.description} />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-vendor">Vendor / penerima</FieldLabel>
            <Input id="expense-vendor" value={vendor} onChange={(event) => setVendor(event.target.value)} maxLength={150} placeholder="Opsional" className="h-11 rounded-xl" />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="expense-reference">No. bukti / referensi</FieldLabel>
            <Input id="expense-reference" value={reference} onChange={(event) => setReference(event.target.value)} maxLength={100} placeholder="Opsional, mis. nomor nota" className="h-11 rounded-xl" />
          </div>
        </div>

        <DialogFooter className="gap-2 pt-2">
          <Button variant="outline" disabled={busy !== null} onClick={() => onOpenChange(false)} className="h-10 rounded-xl px-4">
            Batal
          </Button>
          <Button variant="outline" disabled={busy !== null} onClick={() => void submit(false)} className="h-10 gap-2 rounded-xl px-4">
            {busy === "save" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Simpan draft
          </Button>
          {canPost && (
            <Button disabled={busy !== null} onClick={() => void submit(true)} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
              {busy === "post" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              Simpan & posting
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

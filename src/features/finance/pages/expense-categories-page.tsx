import { useCallback, useState } from "react"
import { CircleAlert, Loader2, Pencil, Plus, Save, Tags, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { AccountSelect, ConfirmDialog, FieldError, FieldLabel } from "@/features/finance/components/finance-ui"
import { useAccounts, type AccountsState } from "@/features/finance/hooks/use-accounts"
import { describeFinanceError, transactionTypeDefinition, transactionTypes } from "@/features/finance/lib/finance-labels"
import { CodePill, IconAction, ListBody } from "@/features/menus/components/menu-list-ui"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useApiResource } from "@/hooks/use-api-resource"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import { isApiError } from "@/types/api"
import type { ExpenseCategory, ExpenseTransactionType } from "@/types/finance"

const headClassName = "text-xs font-semibold tracking-wide text-muted-foreground uppercase"

/** Expense categories: each maps a transaction type to the account it is booked to. */
export default function ExpenseCategoriesPage() {
  const { can } = useAuth()
  const canCreate = can("financial_expenses.create")
  const canUpdate = can("financial_expenses.update")
  const canDelete = can("financial_expenses.delete")
  const accounts = useAccounts()
  const load = useCallback(async (signal: AbortSignal) => (await financeRecordsService.expenseCategories.list({ page: 1, per_page: 200 }, signal)).items, [])
  const { status, data, error, reload } = useApiResource(load)
  const [form, setForm] = useState<{ open: boolean; category: ExpenseCategory | null; session: number }>({ open: false, category: null, session: 0 })
  const [deleting, setDeleting] = useState<ExpenseCategory | null>(null)
  const refresh = () => void reload().catch(() => undefined)

  const createButton = canCreate && (
    <Button onClick={() => setForm((current) => ({ open: true, category: null, session: current.session + 1 }))} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
      <Plus className="size-4" aria-hidden="true" />
      Tambah kategori
    </Button>
  )
  const items = data ?? []

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Keuangan" title="Kategori Pengeluaran" description="Tentukan jenis transaksi dan akun bawaan untuk setiap kategori, misalnya Listrik → Beban listrik dan air." actions={createButton} />

      <section aria-label="Daftar kategori pengeluaran" className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
        <ListBody
          status={status === "loading" ? "loading" : status === "error" ? "error" : "success"}
          error={error}
          isFetching={false}
          isEmpty={items.length === 0}
          hasFilters={false}
          noun="kategori pengeluaran"
          emptyIcon={Tags}
          emptyDescription="Buat kategori seperti Gaji, Listrik & air, Sewa, atau Internet."
          emptyAction={createButton || undefined}
          onRetry={refresh}
          onResetFilters={refresh}
        >
          <div className="overflow-x-auto">
            <Table className="min-w-[760px]">
              <TableHeader>
                <TableRow className="bg-stone-50/80 hover:bg-stone-50/80">
                  <TableHead className={cn(headClassName, "pl-5")}>Kategori</TableHead>
                  <TableHead className={cn(headClassName, "w-44")}>Jenis</TableHead>
                  <TableHead className={cn(headClassName, "w-64")}>Akun bawaan</TableHead>
                  <TableHead className={cn(headClassName, "w-28")}>Status</TableHead>
                  <TableHead className={cn(headClassName, "w-28 pr-5")}>
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((category) => (
                  <TableRow key={category.id}>
                    <TableCell className="max-w-0 py-3 pl-5 whitespace-normal">
                      <p className="truncate font-medium">{category.name}</p>
                      <CodePill value={category.code} />
                    </TableCell>
                    <TableCell className="py-3 text-sm">{transactionTypeDefinition(category.transaction_type).label}</TableCell>
                    <TableCell className="py-3 text-sm text-muted-foreground">{category.account ? `${category.account.code} ${category.account.name}` : "—"}</TableCell>
                    <TableCell className="py-3">
                      <ActiveStatusBadge status={category.is_active ? "active" : "inactive"} />
                    </TableCell>
                    <TableCell className="py-3 pr-5">
                      <div className="flex justify-end gap-1">
                        {canUpdate && <IconAction icon={Pencil} label={`Edit ${category.name}`} tooltip="Edit" onClick={() => setForm((current) => ({ open: true, category, session: current.session + 1 }))} />}
                        {canDelete && <IconAction icon={Trash2} label={`Hapus ${category.name}`} tooltip="Hapus" tone="danger" onClick={() => setDeleting(category)} />}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ListBody>
      </section>

      {form.open && (
        <CategoryFormDialog
          key={form.session}
          category={form.category}
          accounts={accounts}
          onClose={() => setForm((current) => ({ ...current, open: false }))}
          onSaved={() => {
            setForm((current) => ({ ...current, open: false }))
            refresh()
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Hapus kategori?"
          description={`Kategori "${deleting.name}" dihapus permanen. Kategori yang sudah dipakai pengeluaran tidak bisa dihapus; nonaktifkan saja.`}
          confirmLabel="Ya, hapus"
          tone="danger"
          onConfirm={async () => {
            try {
              await financeRecordsService.expenseCategories.remove(deleting.id)
              toast.success("Kategori dihapus", { description: deleting.name })
              refresh()

              return true
            } catch (deleteError) {
              toast.error("Kategori gagal dihapus", { description: describeFinanceError(deleteError, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
    </div>
  )
}

function CategoryFormDialog({ category, accounts, onClose, onSaved }: { category: ExpenseCategory | null; accounts: AccountsState; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(category?.code ?? "")
  const [name, setName] = useState(category?.name ?? "")
  const [type, setType] = useState<ExpenseTransactionType>(category?.transaction_type ?? "OPERATING_EXPENSE")
  const [accountId, setAccountId] = useState<number | null>(category?.account_id ?? null)
  const [description, setDescription] = useState(category?.description ?? "")
  const [isActive, setIsActive] = useState(category?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const definition = transactionTypeDefinition(type)

  const save = async () => {
    const next: Record<string, string> = {}
    if (!/^[A-Za-z0-9\-_]+$/.test(code.trim())) next.code = "Isi kode: huruf, angka, - atau _ tanpa spasi."
    if (name.trim() === "") next.name = "Isi nama kategori."
    if (!accountId) next.account_id = "Pilih akun."
    setErrors(next)

    if (Object.keys(next).length > 0 || !accountId) {
      return
    }

    setIsSaving(true)
    setSubmitError(null)
    const payload = { code: code.trim().toUpperCase(), name: name.trim(), transaction_type: type, account_id: accountId, description: description.trim() || null, is_active: isActive }

    try {
      await (category ? financeRecordsService.expenseCategories.update(category.id, payload) : financeRecordsService.expenseCategories.create(payload))
      toast.success(category ? "Kategori disimpan" : "Kategori ditambahkan", { description: payload.name })
      onSaved()
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([key, messages]) => [key, describeFinanceError({ ...error, errors: { [key]: messages } }, messages[0] ?? "")])))
      }

      setSubmitError(describeFinanceError(error, "Kategori gagal disimpan."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{category ? "Edit kategori" : "Tambah kategori pengeluaran"}</DialogTitle>
          <DialogDescription>Jenis transaksi menentukan akun yang boleh dipakai.</DialogDescription>
        </DialogHeader>
        {submitError && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {submitError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_160px]">
          <div className="space-y-1.5">
            <FieldLabel htmlFor="category-name" required>
              Nama
            </FieldLabel>
            <Input id="category-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={100} placeholder="Mis. Listrik & air" className="h-11 rounded-xl" autoFocus />
            <FieldError message={errors.name} />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="category-code" required>
              Kode
            </FieldLabel>
            <Input id="category-code" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} maxLength={50} placeholder="LISTRIK" className="h-11 rounded-xl font-mono uppercase" />
            <FieldError message={errors.code} />
          </div>
        </div>
        <div className="space-y-2">
          <FieldLabel required>Jenis transaksi</FieldLabel>
          <div role="radiogroup" aria-label="Jenis transaksi" className="grid gap-2 sm:grid-cols-2">
            {transactionTypes.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={type === option.value}
                onClick={() => {
                  setType(option.value)
                  setAccountId(null)
                }}
                className={cn("rounded-xl border p-3 text-left text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring", type === option.value ? "border-brand bg-brand-light/50" : "border-border hover:bg-stone-50")}
              >
                <span className="block font-semibold">{option.label}</span>
                <span className="block text-xs text-muted-foreground">{option.description}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="category-account" required>
            Akun bawaan
          </FieldLabel>
          <AccountSelect id="category-account" value={accountId} onChange={setAccountId} accounts={accounts} subtypes={definition.debitSubtypes} allowInactiveId={category?.account_id ?? null} invalid={Boolean(errors.account_id)} />
          <FieldError message={errors.account_id} />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="category-description">Deskripsi</FieldLabel>
          <Textarea id="category-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} rows={2} className="resize-none rounded-xl" />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-stone-50/70 px-4 py-3 text-sm font-medium">
          Status aktif
          <Switch checked={isActive} onCheckedChange={setIsActive} className="data-checked:bg-brand" />
        </label>
        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose} className="h-10 rounded-xl px-4">
            Batal
          </Button>
          <Button disabled={isSaving} onClick={() => void save()} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand">
            {isSaving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
            Simpan
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

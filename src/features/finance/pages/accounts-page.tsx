import { useCallback, useState } from "react"
import { CalendarCheck, CircleAlert, Loader2, Lock, LockOpen, Pencil, Plus, Save, ShieldCheck, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { AccountSelect, ConfirmDialog, FieldError, FieldLabel, StatusPill } from "@/features/finance/components/finance-ui"
import { useAccounts, type AccountsState } from "@/features/finance/hooks/use-accounts"
import { accountTypeLabels, describeFinanceError, subtypeLabels, subtypesByType } from "@/features/finance/lib/finance-labels"
import { IconAction } from "@/features/menus/components/menu-list-ui"
import { useApiResource } from "@/hooks/use-api-resource"
import { cn } from "@/lib/utils"
import { financeRecordsService } from "@/services/finance-records.service"
import { isApiError } from "@/types/api"
import type { Account, AccountingPeriod, AccountSubtype, AccountType } from "@/types/finance"

const monthFormatter = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" })

/** Chart of accounts grouped by type, and the accounting periods (close / reopen). */
export default function AccountsPage() {
  const { can } = useAuth()
  const canManage = can("financial_accounts.manage")
  const accounts = useAccounts()
  const [form, setForm] = useState<{ open: boolean; account: Account | null; session: number }>({ open: false, account: null, session: 0 })
  const [deleting, setDeleting] = useState<Account | null>(null)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Keuangan"
        title="Bagan Akun"
        description="Daftar akun untuk pencatatan berpasangan (double entry). Akun sistem dipakai otomatis oleh kasir, inventori, dan pengeluaran."
        actions={
          canManage && (
            <Button onClick={() => setForm((current) => ({ open: true, account: null, session: current.session + 1 }))} className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
              <Plus className="size-4" aria-hidden="true" />
              Tambah akun
            </Button>
          )
        }
      />

      <Tabs defaultValue="accounts" className="gap-5">
        <TabsList className="h-auto! w-fit rounded-xl border border-border bg-card p-1">
          <TabsTrigger value="accounts" className="h-9 rounded-lg px-4 data-active:bg-brand-light data-active:text-brand-dark">
            Akun
          </TabsTrigger>
          <TabsTrigger value="periods" className="h-9 rounded-lg px-4 data-active:bg-brand-light data-active:text-brand-dark">
            Periode akuntansi
          </TabsTrigger>
        </TabsList>

        <TabsContent value="accounts" className="space-y-4">
          {accounts.status === "loading" ? (
            <p className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Memuat bagan akun…
            </p>
          ) : accounts.status !== "success" ? (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">Bagan akun tidak dapat dimuat.</p>
          ) : (
            (Object.keys(subtypesByType) as AccountType[]).map((type) => {
              const items = accounts.items.filter((account) => account.account_type === type)

              return (
                <section key={type} aria-label={accountTypeLabels[type]} className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
                  <h2 className="flex items-center justify-between border-b border-border bg-stone-50/80 px-5 py-3 text-sm font-semibold">
                    {accountTypeLabels[type]}
                    <span className="text-xs font-normal text-muted-foreground">{items.length} akun</span>
                  </h2>
                  {items.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-muted-foreground">Belum ada akun.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {items.map((account) => (
                        <li key={account.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                          <span className="w-16 font-mono text-sm font-semibold text-foreground">{account.code}</span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium">{account.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {subtypeLabels[account.subtype]} · saldo normal {account.normal_balance === "DEBIT" ? "debit" : "kredit"}
                            </p>
                          </div>
                          {account.is_system && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-sky-200 ring-inset">
                              <ShieldCheck className="size-3" aria-hidden="true" />
                              Sistem
                            </span>
                          )}
                          {!account.is_active && <StatusPill label="Nonaktif" className="bg-stone-100 text-stone-600 ring-stone-200" />}
                          {canManage && (
                            <div className="flex gap-1">
                              <IconAction icon={Pencil} label={`Edit ${account.name}`} tooltip="Edit" onClick={() => setForm((current) => ({ open: true, account, session: current.session + 1 }))} />
                              {!account.is_system && <IconAction icon={Trash2} label={`Hapus ${account.name}`} tooltip="Hapus" tone="danger" onClick={() => setDeleting(account)} />}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              )
            })
          )}
        </TabsContent>

        <TabsContent value="periods">
          <PeriodsPanel canManage={canManage} />
        </TabsContent>
      </Tabs>

      {form.open && (
        <AccountFormDialog
          key={form.session}
          account={form.account}
          accounts={accounts}
          onClose={() => setForm((current) => ({ ...current, open: false }))}
          onSaved={() => {
            setForm((current) => ({ ...current, open: false }))
            accounts.reload()
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Hapus akun?"
          description={`Akun ${deleting.code} ${deleting.name} dihapus permanen. Akun yang sudah dipakai jurnal tidak bisa dihapus; nonaktifkan saja.`}
          confirmLabel="Ya, hapus"
          tone="danger"
          onConfirm={async () => {
            try {
              await financeRecordsService.accounts.remove(deleting.id)
              toast.success("Akun dihapus", { description: deleting.name })
              accounts.reload()

              return true
            } catch (error) {
              toast.error("Akun gagal dihapus", { description: describeFinanceError(error, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
    </div>
  )
}

function AccountFormDialog({ account, accounts, onClose, onSaved }: { account: Account | null; accounts: AccountsState; onClose: () => void; onSaved: () => void }) {
  const [code, setCode] = useState(account?.code ?? "")
  const [name, setName] = useState(account?.name ?? "")
  const [subtype, setSubtype] = useState<AccountSubtype | "">(account?.subtype ?? "")
  const [parentId, setParentId] = useState<number | null>(account?.parent_id ?? null)
  const [description, setDescription] = useState(account?.description ?? "")
  const [isActive, setIsActive] = useState(account?.is_active ?? true)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const save = async () => {
    const next: Record<string, string> = {}
    if (!/^[A-Za-z0-9.-]+$/.test(code.trim())) next.code = "Isi kode: huruf, angka, titik atau tanda hubung."
    if (name.trim() === "") next.name = "Isi nama akun."
    if (!subtype) next.subtype = "Pilih jenis akun."
    setErrors(next)

    if (Object.keys(next).length > 0 || !subtype) {
      return
    }

    setIsSaving(true)
    setSubmitError(null)
    const payload = { code: code.trim(), name: name.trim(), subtype, parent_id: parentId, description: description.trim() || null, is_active: isActive }

    try {
      await (account ? financeRecordsService.accounts.update(account.id, payload) : financeRecordsService.accounts.create(payload))
      toast.success(account ? "Akun disimpan" : "Akun ditambahkan", { description: `${payload.code} ${payload.name}` })
      onSaved()
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        setErrors(Object.fromEntries(Object.entries(error.errors).map(([key, messages]) => [key, describeFinanceError({ ...error, errors: { [key]: messages } }, messages[0] ?? "")])))
      }

      setSubmitError(describeFinanceError(error, "Akun gagal disimpan."))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{account ? "Edit akun" : "Tambah akun"}</DialogTitle>
          <DialogDescription>{account?.is_system ? "Akun sistem: jenisnya tetap dan tidak bisa dinonaktifkan." : "Jenis akun menentukan posisinya di laporan."}</DialogDescription>
        </DialogHeader>
        {submitError && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {submitError}
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
          <div className="space-y-1.5">
            <FieldLabel htmlFor="account-code" required>
              Kode
            </FieldLabel>
            <Input id="account-code" value={code} onChange={(event) => setCode(event.target.value)} maxLength={20} placeholder="6101" className="h-11 rounded-xl font-mono" />
            <FieldError message={errors.code} />
          </div>
          <div className="space-y-1.5">
            <FieldLabel htmlFor="account-name" required>
              Nama akun
            </FieldLabel>
            <Input id="account-name" value={name} onChange={(event) => setName(event.target.value)} maxLength={150} className="h-11 rounded-xl" autoFocus />
            <FieldError message={errors.name} />
          </div>
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="account-subtype" required>
            Jenis akun
          </FieldLabel>
          <Select value={subtype} onValueChange={(value) => setSubtype(value as AccountSubtype)} disabled={account?.is_system}>
            <SelectTrigger id="account-subtype" className="h-11 w-full rounded-xl">
              <SelectValue placeholder="Pilih jenis akun" />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(subtypesByType) as AccountType[]).map((type) => (
                <div key={type}>
                  <p className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{accountTypeLabels[type]}</p>
                  {subtypesByType[type].map((item) => (
                    <SelectItem key={item} value={item}>
                      {subtypeLabels[item]}
                    </SelectItem>
                  ))}
                </div>
              ))}
            </SelectContent>
          </Select>
          <FieldError message={errors.subtype} />
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="account-parent">Akun induk</FieldLabel>
          <AccountSelect id="account-parent" value={parentId} onChange={setParentId} accounts={{ ...accounts, items: accounts.items.filter((item) => item.id !== account?.id) }} placeholder="Tanpa induk" />
          {parentId && (
            <button type="button" onClick={() => setParentId(null)} className="text-xs font-medium text-brand-dark underline-offset-4 hover:underline">
              Hapus akun induk
            </button>
          )}
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="account-description">Deskripsi</FieldLabel>
          <Textarea id="account-description" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={1000} rows={2} className="resize-none rounded-xl" />
        </div>
        <label className="flex items-center justify-between gap-3 rounded-xl border border-border bg-stone-50/70 px-4 py-3 text-sm font-medium">
          Status aktif
          <Switch checked={isActive} onCheckedChange={setIsActive} disabled={account?.is_system} className="data-checked:bg-brand" />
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

/** The last 12 months: closed periods refuse new postings (journals, expenses, sales) dated in them. */
function PeriodsPanel({ canManage }: { canManage: boolean }) {
  const load = useCallback((signal: AbortSignal) => financeRecordsService.periods.list(signal), [])
  const { data, reload } = useApiResource(load)
  const [pending, setPending] = useState<{ year: number; month: number; close: boolean } | null>(null)
  const stored = new Map((Array.isArray(data) ? data : []).map((period: AccountingPeriod) => [period.period, period]))
  // Computed once per mount: the current month and the eleven before it.
  const [months] = useState(() => {
    const now = new Date()

    return Array.from({ length: 12 }, (_, index) => new Date(now.getFullYear(), now.getMonth() - index, 1))
  })

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <p className="flex items-start gap-2 border-b border-border px-5 py-3 text-sm text-muted-foreground">
        <CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Tutup periode setelah pembukuan bulan itu selesai. Transaksi bertanggal di periode tertutup akan ditolak sampai periodenya dibuka kembali.
      </p>
      <ul className="divide-y divide-border">
        {months.map((date) => {
          const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
          const isClosed = stored.get(key)?.status === "CLOSED"

          return (
            <li key={key} className="flex items-center gap-3 px-5 py-3">
              <span className="flex-1 font-medium capitalize">{monthFormatter.format(date)}</span>
              <StatusPill label={isClosed ? "Ditutup" : "Terbuka"} className={isClosed ? "bg-stone-100 text-stone-700 ring-stone-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200"} />
              {canManage && (
                <Button variant="outline" size="sm" onClick={() => setPending({ year: date.getFullYear(), month: date.getMonth() + 1, close: !isClosed })} className={cn("h-9 gap-1.5 rounded-lg", !isClosed && "text-red-600 hover:bg-red-50")}>
                  {isClosed ? <LockOpen className="size-3.5" aria-hidden="true" /> : <Lock className="size-3.5" aria-hidden="true" />}
                  {isClosed ? "Buka kembali" : "Tutup"}
                </Button>
              )}
            </li>
          )
        })}
      </ul>

      {pending && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          title={pending.close ? "Tutup periode?" : "Buka kembali periode?"}
          description={pending.close ? "Setelah ditutup, tidak ada jurnal baru yang bisa diposting untuk bulan ini." : "Jurnal baru bisa diposting lagi untuk bulan ini."}
          confirmLabel={pending.close ? "Ya, tutup" : "Ya, buka kembali"}
          tone={pending.close ? "danger" : "default"}
          onConfirm={async () => {
            try {
              await (pending.close ? financeRecordsService.periods.close(pending.year, pending.month) : financeRecordsService.periods.reopen(pending.year, pending.month))
              toast.success(pending.close ? "Periode ditutup" : "Periode dibuka kembali")
              void reload().catch(() => undefined)

              return true
            } catch (error) {
              toast.error("Periode gagal diubah", { description: describeFinanceError(error, "Silakan coba lagi.") })

              return false
            }
          }}
        />
      )}
    </section>
  )
}

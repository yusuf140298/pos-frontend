import { useState, type ReactNode } from "react"
import { CalendarRange, Loader2 } from "lucide-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { AccountsState } from "@/features/finance/hooks/use-accounts"
import { subtypeLabels } from "@/features/finance/lib/finance-labels"
import { cn } from "@/lib/utils"
import type { Account, AccountSubtype } from "@/types/finance"

export function StatusPill({ label, className }: { label: string; className: string }) {
  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", className)}>{label}</span>
}

interface AccountSelectProps {
  id?: string
  value: number | null
  onChange: (accountId: number) => void
  accounts: AccountsState
  /** Only accounts of these subtypes are offered. */
  subtypes?: AccountSubtype[]
  placeholder?: string
  disabled?: boolean
  /** Keeps a since-deactivated account selectable when it is the current value. */
  allowInactiveId?: number | null
  invalid?: boolean
}

/** Account picker grouped by subtype, active accounts only. */
export function AccountSelect({ id, value, onChange, accounts, subtypes, placeholder = "Pilih akun", disabled = false, allowInactiveId = null, invalid = false }: AccountSelectProps) {
  const options = accounts.items.filter((account) => (account.is_active || account.id === allowInactiveId) && (!subtypes || subtypes.includes(account.subtype)))
  const groups = new Map<AccountSubtype, Account[]>()

  for (const account of options) {
    groups.set(account.subtype, [...(groups.get(account.subtype) ?? []), account])
  }

  return (
    <Select value={value ? String(value) : ""} onValueChange={(next) => onChange(Number(next))} disabled={disabled || accounts.status === "loading"}>
      <SelectTrigger id={id} aria-invalid={invalid || undefined} className="h-11 w-full rounded-xl">
        <SelectValue placeholder={accounts.status === "loading" ? "Memuat akun…" : accounts.status === "forbidden" ? "Tidak ada akses bagan akun" : options.length === 0 ? "Belum ada akun yang sesuai" : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {[...groups.entries()].map(([subtype, items]) => (
          <div key={subtype}>
            <p className="px-2 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{subtypeLabels[subtype]}</p>
            {items.map((account) => (
              <SelectItem key={account.id} value={String(account.id)}>
                <span className="font-mono text-xs text-muted-foreground">{account.code}</span> {account.name}
              </SelectItem>
            ))}
          </div>
        ))}
      </SelectContent>
    </Select>
  )
}

interface ReasonDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  onConfirm: (reason: string) => Promise<boolean>
}

/** Asks for a reason (required by reversals) before running the action. Render with a new `key`. */
export function ReasonDialog({ open, onOpenChange, title, description, confirmLabel, onConfirm }: ReasonDialogProps) {
  const [reason, setReason] = useState("")
  const [isBusy, setIsBusy] = useState(false)

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isBusy && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <Textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={255} rows={3} autoFocus placeholder="Alasan" aria-label="Alasan" className="resize-none rounded-xl" />
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isBusy} className="h-10 rounded-xl px-4">
              Batal
            </Button>
          </AlertDialogCancel>
          <Button
            disabled={isBusy || reason.trim() === ""}
            onClick={async () => {
              setIsBusy(true)
              const done = await onConfirm(reason.trim())
              setIsBusy(false)

              if (done) {
                onOpenChange(false)
              }
            }}
            className="h-10 gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700"
          >
            {isBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: ReactNode
  confirmLabel: string
  tone?: "default" | "danger"
  onConfirm: () => Promise<boolean>
}

export function ConfirmDialog({ open, onOpenChange, title, description, confirmLabel, tone = "default", onConfirm }: ConfirmDialogProps) {
  const [isBusy, setIsBusy] = useState(false)

  return (
    <AlertDialog open={open} onOpenChange={(next) => !isBusy && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isBusy} className="h-10 rounded-xl px-4">
              Batal
            </Button>
          </AlertDialogCancel>
          <Button
            disabled={isBusy}
            onClick={async () => {
              setIsBusy(true)
              const done = await onConfirm()
              setIsBusy(false)

              if (done) {
                onOpenChange(false)
              }
            }}
            className={cn("h-10 gap-2 rounded-xl px-4 font-semibold", tone === "danger" ? "bg-red-600 text-white hover:bg-red-700" : "shadow-brand")}
          >
            {isBusy && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
            {confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** Date range filter used by the finance lists ("from" / "to" in the URL). */
export function DateRangeFilter({ from, to, onChange }: { from: string | null; to: string | null; onChange: (changes: { from?: string | null; to?: string | null }) => void }) {
  return (
    <div className="flex min-w-0 items-center gap-2" role="group" aria-label="Rentang tanggal">
      <CalendarRange className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <Input type="date" value={from ?? ""} max={to ?? undefined} onChange={(event) => onChange({ from: event.target.value || null })} aria-label="Dari tanggal" className="h-9 min-w-0 flex-1 rounded-lg" />
      <span aria-hidden="true" className="text-muted-foreground">
        –
      </span>
      <Input type="date" value={to ?? ""} min={from ?? undefined} onChange={(event) => onChange({ to: event.target.value || null })} aria-label="Sampai tanggal" className="h-9 min-w-0 flex-1 rounded-lg" />
    </div>
  )
}

export function FieldLabel({ htmlFor, children, required = false }: { htmlFor?: string; children: ReactNode; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium text-foreground">
      {children}
      {required && (
        <span className="text-red-600" aria-hidden="true">
          {" "}
          *
        </span>
      )}
    </label>
  )
}

export function FieldError({ message }: { message?: string | null }) {
  return message ? <p className="text-xs font-medium text-red-600">{message}</p> : null
}

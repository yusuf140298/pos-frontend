import { useCallback, useEffect, useRef, useState } from "react"
import { ArrowLeft, Banknote, CheckCircle2, ChefHat, CircleAlert, CreditCard, Delete, Loader2, Printer, QrCode, RefreshCw, ShoppingBag, XCircle } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { describePosError, orderTypeLabels } from "@/features/pos/lib/pos-messages"
import { printLines, type PaperWidth } from "@/features/pos/lib/pos-print"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { posService } from "@/services/pos.service"
import type { ApiError } from "@/types/api"
import type { PaymentOptions, PaymentResult, PosPayment, PosPaymentMethod, PosTransaction } from "@/types/pos"

const QRIS_POLL_MS = 3_000
const methodIcons: Record<PosPaymentMethod, typeof Banknote> = { CASH: Banknote, QRIS: QrCode, DEBIT: CreditCard }

type Stage = { kind: "method" } | { kind: "cash" } | { kind: "debit"; payment: PosPayment | null } | { kind: "qris"; payment: PosPayment } | { kind: "success"; transaction: PosTransaction; payment: PosPayment }

interface PaymentDialogProps {
  /** The order waiting for payment. */
  transaction: PosTransaction
  open: boolean
  onOpenChange: (open: boolean) => void
  canConfirmDebit: boolean
  paper: PaperWidth
  /** The order went back to the cart (reopen). */
  onReopened: (transaction: PosTransaction) => void
  /** The order is paid; the caller starts a new one when the cashier is done. */
  onPaid: (transaction: PosTransaction) => void
  onFinish: () => void
}

/** Quick cash amounts: exact, then the next round notes above the total. */
function quickAmounts(total: number): number[] {
  const steps = [5_000, 10_000, 20_000, 50_000, 100_000]
  const amounts = new Set<number>([Math.ceil(total)])

  for (const step of steps) {
    amounts.add(Math.ceil(total / step) * step)
  }

  amounts.add(Math.max(100_000, Math.ceil(total / 100_000) * 100_000))

  return [...amounts].filter((amount) => amount >= total).sort((a, b) => a - b).slice(0, 6)
}

function initialStage(transaction: PosTransaction): Stage {
  const pending = transaction.payments?.find((payment) => payment.payment_status === "PENDING")

  if (pending?.payment_method === "QRIS") {
    return { kind: "qris", payment: pending }
  }

  if (pending?.payment_method === "DEBIT") {
    return { kind: "debit", payment: pending }
  }

  return { kind: "method" }
}

/**
 * Takes the payment of a checked-out order: cash (settled at once, with change), QRIS
 * (QR from the provider, status polled) or debit (EDC reference, confirmed manually).
 * Ends on a success screen with the queue number and print buttons. Render with a new `key`.
 */
export function PaymentDialog({ transaction, open, onOpenChange, canConfirmDebit, paper, onReopened, onPaid, onFinish }: PaymentDialogProps) {
  const [stage, setStage] = useState<Stage>(() => initialStage(transaction))
  const [current, setCurrent] = useState(transaction)
  const [isWorking, setIsWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const loadOptions = useCallback((signal: AbortSignal) => posService.paymentOptions(transaction.id, signal), [transaction.id])
  const options = useApiResource(loadOptions)

  const settle = useCallback(
    (result: PaymentResult) => {
      setCurrent(result.transaction)

      if (result.payment.payment_status === "PAID") {
        setStage({ kind: "success", transaction: result.transaction, payment: result.payment })
        onPaid(result.transaction)
      }
    },
    [onPaid],
  )

  const runAction = async (action: () => Promise<void>, fallback: string) => {
    setIsWorking(true)
    setError(null)

    try {
      await action()
    } catch (actionError) {
      setError(describePosError(actionError, fallback))
    } finally {
      setIsWorking(false)
    }
  }

  const reopen = () =>
    runAction(async () => {
      const reopened = await posService.reopen(current.id)
      onReopened(reopened)
      onOpenChange(false)
    }, "Pesanan gagal dibuka kembali.")

  const isSuccess = stage.kind === "success"
  const amountDue = current.grand_total

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isWorking && (isSuccess && !nextOpen ? onFinish() : onOpenChange(nextOpen))}>
      <DialogContent
        className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl"
        onInteractOutside={(event) => event.preventDefault()}
        showCloseButton={!isWorking}
      >
        {isSuccess ? (
          <SuccessView transaction={stage.transaction} payment={stage.payment} paper={paper} onFinish={onFinish} />
        ) : (
          <>
            <DialogHeader className="border-b border-border p-5 text-left">
              <DialogTitle className="text-xl">Pembayaran</DialogTitle>
              <DialogDescription>
                <span className="font-mono">{current.transaction_number}</span>
                {current.order_type && ` · ${orderTypeLabels[current.order_type]}`}
                {current.table && ` · Meja ${current.table.table_number}`}
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              <div className="rounded-2xl bg-stone-900 px-5 py-4 text-center text-white">
                <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Total tagihan</p>
                <p className="text-4xl font-extrabold tracking-tight tabular-nums">{formatRupiah(amountDue)}</p>
              </div>

              {error && (
                <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 duration-200">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  {error}
                </p>
              )}

              {stage.kind === "method" && (
                <MethodPicker
                  options={options}
                  onPick={(method) => {
                    setError(null)

                    if (method === "CASH") {
                      setStage({ kind: "cash" })
                    } else if (method === "DEBIT") {
                      setStage({ kind: "debit", payment: null })
                    } else {
                      void runAction(async () => {
                        const result = await posService.pay(current.id, "QRIS", {})
                        setCurrent(result.transaction)
                        setStage({ kind: "qris", payment: result.payment })
                      }, "QRIS gagal dibuat.")
                    }
                  }}
                  disabled={isWorking}
                />
              )}

              {stage.kind === "cash" && (
                <CashForm
                  amountDue={amountDue}
                  disabled={isWorking}
                  onSubmit={(received) =>
                    runAction(async () => {
                      settle(await posService.pay(current.id, "CASH", { amount_received: received }))
                    }, "Pembayaran tunai gagal.")
                  }
                />
              )}

              {stage.kind === "debit" && (
                <DebitForm
                  payment={stage.payment}
                  canConfirm={canConfirmDebit}
                  disabled={isWorking}
                  onSubmit={(reference) =>
                    runAction(async () => {
                      let payment = stage.payment

                      if (!payment) {
                        const started = await posService.pay(current.id, "DEBIT", { payment_reference: reference })
                        payment = started.payment
                        setCurrent(started.transaction)
                        setStage({ kind: "debit", payment })
                      }

                      if (canConfirmDebit) {
                        settle(await posService.confirmPayment(payment.id, reference))
                      }
                    }, "Pembayaran debit gagal.")
                  }
                />
              )}

              {stage.kind === "qris" && (
                <QrisView
                  payment={stage.payment}
                  disabled={isWorking}
                  onUpdate={(result) => {
                    setCurrent(result.transaction)

                    if (result.payment.payment_status === "PAID") {
                      settle(result)
                    } else if (result.payment.payment_status !== "PENDING") {
                      setError(`QRIS ${result.payment.payment_status === "EXPIRED" ? "kedaluwarsa" : "tidak berhasil"}. Pilih metode lain atau buat QRIS baru.`)
                      setStage({ kind: "method" })
                    } else {
                      setStage({ kind: "qris", payment: result.payment })
                    }
                  }}
                  onCheck={() =>
                    runAction(async () => {
                      const result = await posService.confirmPayment(stage.payment.id)
                      setCurrent(result.transaction)

                      if (result.payment.payment_status === "PAID") {
                        settle(result)
                      } else {
                        toast.info("Pembayaran QRIS belum diterima", { id: "pos-qris-check" })
                      }
                    }, "Status QRIS gagal dicek.")
                  }
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-stone-50 p-4">
              {stage.kind === "method" ? (
                <Button variant="outline" disabled={isWorking} onClick={() => void reopen()} className="h-12 gap-2 rounded-xl px-4">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Ubah pesanan
                </Button>
              ) : stage.kind === "cash" || (stage.kind === "debit" && stage.payment === null) ? (
                <Button variant="outline" disabled={isWorking} onClick={() => setStage({ kind: "method" })} className="h-12 gap-2 rounded-xl px-4">
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Metode lain
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={isWorking}
                  onClick={() =>
                    void runAction(async () => {
                      const pending = stage.kind === "qris" ? stage.payment : stage.kind === "debit" ? stage.payment : null

                      if (pending) {
                        const result = await posService.cancelPayment(pending.id, "Dibatalkan kasir")
                        setCurrent(result.transaction)
                      }

                      setStage({ kind: "method" })
                    }, "Pembayaran gagal dibatalkan.")
                  }
                  className="h-12 gap-2 rounded-xl px-4 text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <XCircle className="size-4" aria-hidden="true" />
                  Batalkan pembayaran
                </Button>
              )}
              {isWorking && (
                <span className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  Memproses…
                </span>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

interface PaymentOptionsState {
  status: "loading" | "success" | "error"
  data: PaymentOptions | undefined
  error: ApiError | null
  reload: () => Promise<PaymentOptions>
}

function MethodPicker({ options, onPick, disabled }: { options: PaymentOptionsState; onPick: (method: PosPaymentMethod) => void; disabled: boolean }) {
  if (options.status === "loading") {
    return (
      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        Memuat metode pembayaran…
      </div>
    )
  }

  if (options.status === "error" || !options.data) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center text-sm text-red-700">
        {describePosError(options.error, "Metode pembayaran tidak dapat dimuat.")}
        <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={() => void options.reload().catch(() => undefined)}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Coba lagi
        </Button>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-3" role="group" aria-label="Metode pembayaran">
      {options.data.methods.map((method) => {
        const Icon = methodIcons[method.method]
        const note = method.method === "QRIS" && method.configured === false ? "Belum diatur" : !method.enabled ? "Tidak tersedia" : null

        return (
          <button
            key={method.method}
            type="button"
            disabled={disabled || !method.enabled}
            onClick={() => onPick(method.method)}
            className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-border bg-card p-3 text-center transition-all outline-none hover:border-brand hover:bg-brand-light/40 focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icon className="size-10 text-brand" aria-hidden="true" />
            <span className="text-base font-extrabold text-foreground">{method.label}</span>
            {note && <span className="text-[11px] text-muted-foreground">{note}</span>}
          </button>
        )
      })}
    </div>
  )
}

function CashForm({ amountDue, disabled, onSubmit }: { amountDue: number; disabled: boolean; onSubmit: (received: string) => void }) {
  const [digits, setDigits] = useState("")
  const received = Number(digits || 0)
  const change = received - amountDue
  const press = (key: string) => setDigits((current) => (current + key).replace(/^0+(?=\d)/, "").slice(0, 12))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border p-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">Uang diterima</p>
          <p className="text-2xl font-extrabold tabular-nums" aria-live="polite">
            {formatRupiah(received)}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-medium text-muted-foreground">Kembalian</p>
          <p className={cn("text-2xl font-extrabold tabular-nums", change >= 0 ? "text-emerald-600" : "text-red-600")}>{change >= 0 ? formatRupiah(change) : `−${formatRupiah(-change)}`}</p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Nominal cepat">
        {quickAmounts(amountDue).map((amount, index) => (
          <Button key={amount} type="button" variant="outline" disabled={disabled} onClick={() => setDigits(String(amount))} className="h-12 rounded-xl text-sm font-bold">
            {index === 0 ? "Uang pas" : formatRupiah(amount)}
          </Button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Keypad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0"].map((key) => (
          <Button key={key} type="button" variant="outline" disabled={disabled} onClick={() => press(key)} className="h-14 rounded-xl text-xl font-bold">
            {key}
          </Button>
        ))}
        <Button type="button" variant="outline" disabled={disabled} aria-label="Hapus angka" onClick={() => setDigits((current) => current.slice(0, -1))} onDoubleClick={() => setDigits("")} className="h-14 rounded-xl">
          <Delete className="size-5" aria-hidden="true" />
        </Button>
      </div>

      <Button disabled={disabled || received < amountDue} onClick={() => onSubmit(String(received))} className="h-16 w-full gap-2 rounded-2xl text-lg font-extrabold shadow-brand disabled:shadow-none">
        <Banknote className="size-5" aria-hidden="true" />
        {received < amountDue ? "Uang belum cukup" : `Terima ${formatRupiah(received)}`}
      </Button>
    </div>
  )
}

function DebitForm({ payment, canConfirm, disabled, onSubmit }: { payment: PosPayment | null; canConfirm: boolean; disabled: boolean; onSubmit: (reference: string) => void }) {
  const [reference, setReference] = useState(payment?.payment_reference ?? "")
  const isValid = /^[A-Za-z0-9][A-Za-z0-9\-_/.]*$/.test(reference.trim()) && !/^\d{13,19}$/.test(reference.trim())

  return (
    <div className="space-y-4">
      <ol className="space-y-1.5 rounded-2xl bg-stone-50 p-4 text-sm text-stone-700">
        <li>1. Masukkan nominal di mesin EDC dan minta pelanggan menempelkan / memasukkan kartu.</li>
        <li>2. Setelah EDC mencetak struk berhasil, salin nomor approval / trace-nya.</li>
        <li>3. Jangan isi nomor kartu.</li>
      </ol>
      <div className="space-y-1.5">
        <label htmlFor="pos-debit-reference" className="text-sm font-semibold">
          Nomor approval / referensi EDC
        </label>
        <Input
          id="pos-debit-reference"
          value={reference}
          onChange={(event) => setReference(event.target.value.toUpperCase())}
          maxLength={100}
          autoFocus
          autoComplete="off"
          placeholder="Mis. 123456"
          className="h-14 rounded-xl font-mono text-xl"
        />
      </div>
      {!canConfirm && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Akun Anda tidak bisa mengonfirmasi debit. Minta supervisor mengonfirmasi pembayaran ini.</p>}
      <Button disabled={disabled || !isValid} onClick={() => onSubmit(reference.trim())} className="h-16 w-full gap-2 rounded-2xl text-lg font-extrabold shadow-brand disabled:shadow-none">
        <CreditCard className="size-5" aria-hidden="true" />
        {canConfirm ? "Konfirmasi pembayaran" : "Catat pembayaran debit"}
      </Button>
    </div>
  )
}

function QrisView({ payment, disabled, onUpdate, onCheck }: { payment: PosPayment; disabled: boolean; onUpdate: (result: PaymentResult) => void; onCheck: () => void }) {
  const [now, setNow] = useState(() => Date.now())
  const onUpdateRef = useRef(onUpdate)
  const qrUrl = payment.qris?.qr_code_url ?? null
  const expiresAt = payment.qris?.expires_at ?? payment.expires_at
  const secondsLeft = expiresAt ? Math.max(0, Math.round((new Date(expiresAt).getTime() - now) / 1000)) : null

  useEffect(() => {
    onUpdateRef.current = onUpdate
  }, [onUpdate])

  // Polls the stored status (set by the provider's webhook) until it is no longer pending.
  useEffect(() => {
    const ticker = window.setInterval(() => setNow(Date.now()), 1_000)
    const controller = new AbortController()
    const poller = window.setInterval(() => {
      posService
        .getPayment(payment.id, controller.signal)
        .then((result) => {
          if (result.payment.payment_status !== "PENDING" || result.payment.qris?.qr_code_url !== qrUrl) {
            onUpdateRef.current(result)
          }
        })
        .catch(() => undefined)
    }, QRIS_POLL_MS)

    return () => {
      window.clearInterval(ticker)
      window.clearInterval(poller)
      controller.abort()
    }
  }, [payment.id, qrUrl])

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="rounded-3xl bg-white p-4 shadow-soft ring-1 ring-border">
        {qrUrl ? (
          <img src={qrUrl} alt="Kode QRIS untuk dipindai pelanggan" className="size-64 object-contain" />
        ) : (
          <div className="flex size-64 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <QrCode className="size-12 text-stone-300" aria-hidden="true" />
            Gambar QR belum tersedia dari penyedia pembayaran.
          </div>
        )}
      </div>
      <div className="space-y-1">
        <p className="flex items-center justify-center gap-2 text-sm font-semibold text-foreground">
          <Loader2 className="size-4 animate-spin text-brand" aria-hidden="true" />
          Menunggu pelanggan membayar…
        </p>
        {secondsLeft !== null && (
          <p className={cn("text-sm tabular-nums", secondsLeft < 60 ? "text-red-600" : "text-muted-foreground")}>
            Berlaku {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")} lagi
          </p>
        )}
        <p className="text-xs text-muted-foreground">Status diperbarui otomatis. Tidak perlu menekan apa pun setelah pelanggan membayar.</p>
      </div>
      <Button variant="outline" disabled={disabled} onClick={onCheck} className="h-12 gap-2 rounded-xl px-5">
        <RefreshCw className="size-4" aria-hidden="true" />
        Cek status sekarang
      </Button>
    </div>
  )
}

function SuccessView({ transaction, payment, paper, onFinish }: { transaction: PosTransaction; payment: PosPayment; paper: PaperWidth; onFinish: () => void }) {
  const [printing, setPrinting] = useState<"receipt" | "ticket" | null>(null)

  const print = async (kind: "receipt" | "ticket") => {
    setPrinting(kind)

    try {
      const document = kind === "receipt" ? await posService.receipt(transaction.id, paper) : await posService.orderTicket(transaction.id, paper)
      printLines(document.printable.lines, document.printable.paper, kind === "receipt" ? "Struk" : "Tiket dapur")
    } catch (printError) {
      toast.error("Gagal menyiapkan cetakan", { description: describePosError(printError, "Silakan coba lagi.") })
    } finally {
      setPrinting(null)
    }
  }

  return (
    <div className="flex flex-col items-center gap-5 p-6 text-center animate-in fade-in-0 zoom-in-95 duration-300">
      <span className="flex size-20 items-center justify-center rounded-full bg-emerald-100">
        <CheckCircle2 className="size-12 text-emerald-600" aria-hidden="true" />
      </span>
      <div>
        <DialogTitle className="text-2xl font-extrabold">Pembayaran berhasil</DialogTitle>
        <DialogDescription className="mt-1">
          {payment.payment_method === "CASH" ? "Tunai" : payment.payment_method === "QRIS" ? "QRIS" : "Kartu debit"} · <span className="font-mono">{transaction.transaction_number}</span>
        </DialogDescription>
      </div>

      {transaction.queue && (
        <div className="w-full rounded-3xl bg-brand px-6 py-5 text-white shadow-brand">
          <p className="text-sm font-semibold tracking-wider text-white/80 uppercase">Nomor antrean</p>
          <p className="text-6xl font-black tracking-tight">{transaction.queue.queue_number}</p>
          {transaction.table && <p className="mt-1 text-sm text-white/90">Meja {transaction.table.table_number}</p>}
        </div>
      )}

      {payment.payment_method === "CASH" && payment.change_amount !== null && (
        <div className="w-full rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-5 py-4">
          <p className="text-sm font-medium text-emerald-800">Kembalian</p>
          <p className="text-4xl font-extrabold text-emerald-700 tabular-nums">{formatRupiah(payment.change_amount)}</p>
          <p className="text-xs text-emerald-800">
            Diterima {formatRupiah(payment.amount_received ?? 0)} · tagihan {formatRupiah(payment.amount)}
          </p>
        </div>
      )}

      <div className="grid w-full grid-cols-2 gap-3">
        <Button variant="outline" disabled={printing !== null} onClick={() => void print("receipt")} className="h-14 gap-2 rounded-2xl text-base font-bold">
          {printing === "receipt" ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Printer className="size-5" aria-hidden="true" />}
          Cetak struk
        </Button>
        <Button variant="outline" disabled={printing !== null} onClick={() => void print("ticket")} className="h-14 gap-2 rounded-2xl text-base font-bold">
          {printing === "ticket" ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <ChefHat className="size-5" aria-hidden="true" />}
          Tiket dapur
        </Button>
      </div>
      <Button autoFocus onClick={onFinish} className="h-16 w-full gap-2 rounded-2xl text-lg font-extrabold shadow-brand">
        <ShoppingBag className="size-5" aria-hidden="true" />
        Pesanan baru
      </Button>
    </div>
  )
}

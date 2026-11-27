import { useState } from "react"
import { Armchair, BadgePercent, ChevronRight, Loader2, Minus, PencilLine, Plus, ShoppingBag, TicketPercent, Trash2, Wallet, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { PosOrder } from "@/features/pos/hooks/use-pos-order"
import { orderTypeLabels, translatePosMessage } from "@/features/pos/lib/pos-messages"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import type { PosOrderType, PosTransactionItem } from "@/types/pos"

interface CartPanelProps {
  order: PosOrder
  canCreate: boolean
  canCheckout: boolean
  /** Opens the options dialog for a line (when its menu has options). */
  onEditLine: (item: PosTransactionItem) => void
  onPickTable: () => void
  onPay: () => void
  onDiscard: () => void
}

/** The order being rung up: order type, lines, promo code, totals and the pay button. */
export function CartPanel({ order, canCreate, canCheckout, onEditLine, onPickTable, onPay, onDiscard }: CartPanelProps) {
  const { transaction, isBusy, orderType, table } = order
  const items = transaction?.items ?? []
  const isDraft = !transaction || transaction.status === "DRAFT"
  const isEditable = isDraft && canCreate
  const [codeInput, setCodeInput] = useState("")
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)
  const needsTable = orderType === "DINE_IN" && !table

  const changeType = (type: PosOrderType) => {
    if (type === orderType) {
      return
    }

    if (type === "DINE_IN") {
      onPickTable()
    } else {
      void order.changeOrderType("TAKE_AWAY", null)
    }
  }

  const applyCode = () => {
    const code = codeInput.trim().toUpperCase()

    if (code !== "") {
      void order.applyPromotionCode(code).then((result) => result && setCodeInput(""))
    }
  }

  return (
    <aside aria-label="Pesanan" className="flex h-full min-h-0 flex-col bg-card">
      <div className="space-y-3 border-b border-border p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-foreground">
            <ShoppingBag className="size-5 text-brand" aria-hidden="true" />
            Pesanan
            {itemCount > 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white tabular-nums">{itemCount}</span>}
          </h2>
          <span className="font-mono text-xs text-muted-foreground">{transaction?.transaction_number ?? "Pesanan baru"}</span>
        </div>

        <div role="radiogroup" aria-label="Tipe pesanan" className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1">
          {(["DINE_IN", "TAKE_AWAY"] as const).map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={orderType === type}
              disabled={!isEditable || isBusy}
              onClick={() => changeType(type)}
              className={cn(
                "h-11 rounded-lg text-sm font-bold transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed",
                orderType === type ? "bg-card text-brand-dark shadow-sm" : "text-stone-500 hover:text-foreground",
              )}
            >
              {orderTypeLabels[type]}
            </button>
          ))}
        </div>

        {orderType === "DINE_IN" && (
          <button
            type="button"
            disabled={!isEditable || isBusy}
            onClick={onPickTable}
            className={cn(
              "flex h-11 w-full items-center gap-2 rounded-xl border-2 px-3 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
              table ? "border-brand/30 bg-brand-light/50 text-brand-dark" : "border-dashed border-amber-400 bg-amber-50 text-amber-900",
            )}
          >
            <Armchair className="size-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-left">{table ? `Meja ${table.table_number}${table.area ? ` · ${table.area}` : ""}` : "Pilih meja"}</span>
            {isEditable && <ChevronRight className="size-4 shrink-0" aria-hidden="true" />}
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-stone-100">
              <ShoppingBag className="size-7 text-stone-300" aria-hidden="true" />
            </span>
            <p className="font-semibold text-foreground">Belum ada menu</p>
            <p className="text-sm text-muted-foreground">Ketuk menu di sebelah kiri untuk menambahkannya.</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((item) => (
              <li key={item.id} className="space-y-2 px-4 py-3 animate-in fade-in-0 slide-in-from-right-2 duration-200">
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    disabled={!isEditable || isBusy}
                    onClick={() => onEditLine(item)}
                    className="min-w-0 flex-1 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  >
                    <span className="block text-sm leading-snug font-bold text-foreground">{item.menu_name}</span>
                    {item.options.length > 0 && (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {item.options.map((option) => `${option.quantity > 1 ? `${option.quantity}× ` : ""}${option.name}`).join(", ")}
                      </span>
                    )}
                    {item.notes && <span className="mt-0.5 flex items-center gap-1 text-xs text-amber-700 italic">"{item.notes}"</span>}
                    {isEditable && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-brand-dark">
                        <PencilLine className="size-3" aria-hidden="true" />
                        Ubah
                      </span>
                    )}
                  </button>
                  <div className="shrink-0 text-right tabular-nums">
                    <p className="text-sm font-bold text-foreground">{formatRupiah(item.total)}</p>
                    {item.discount_amount > 0 && <p className="text-xs text-muted-foreground line-through">{formatRupiah(item.subtotal)}</p>}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground tabular-nums">@ {formatRupiah(item.unit_price + item.option_total)}</span>
                  {isEditable ? (
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={item.quantity <= 1 ? `Hapus ${item.menu_name}` : `Kurangi ${item.menu_name}`}
                        disabled={isBusy}
                        onClick={() => void (item.quantity <= 1 ? order.removeItem(item.id) : order.updateItem(item.id, { quantity: item.quantity - 1 }))}
                        className={cn("size-9 rounded-lg", item.quantity <= 1 && "text-red-600 hover:bg-red-50")}
                      >
                        {item.quantity <= 1 ? <Trash2 className="size-4" aria-hidden="true" /> : <Minus className="size-4" aria-hidden="true" />}
                      </Button>
                      <span className="w-8 text-center text-base font-extrabold tabular-nums">{item.quantity}</span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Tambah ${item.menu_name}`}
                        disabled={isBusy || item.quantity >= 1000}
                        onClick={() => void order.updateItem(item.id, { quantity: item.quantity + 1 })}
                        className="size-9 rounded-lg"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </Button>
                    </div>
                  ) : (
                    <span className="text-sm font-bold tabular-nums">× {item.quantity}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t border-border bg-stone-50/80 p-4">
        {isEditable && items.length > 0 && (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <TicketPercent className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                value={codeInput}
                onChange={(event) => setCodeInput(event.target.value.toUpperCase())}
                onKeyDown={(event) => event.key === "Enter" && applyCode()}
                placeholder="Kode promo"
                aria-label="Kode promo"
                maxLength={50}
                autoComplete="off"
                spellCheck={false}
                className="h-10 rounded-lg bg-card pl-9 font-mono uppercase"
              />
            </div>
            <Button variant="outline" disabled={isBusy || codeInput.trim() === ""} onClick={applyCode} className="h-10 rounded-lg px-3 font-semibold">
              Pakai
            </Button>
          </div>
        )}

        {transaction?.promotion_code && (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-card px-3 py-2 text-xs ring-1 ring-border">
            <span className="flex items-center gap-1.5 font-semibold">
              <TicketPercent className="size-3.5 text-brand" aria-hidden="true" />
              Kode <span className="font-mono">{transaction.promotion_code}</span>
            </span>
            {isEditable && (
              <button type="button" onClick={() => void order.applyPromotionCode(null)} aria-label="Hapus kode promo" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}

        {(transaction?.promotions ?? []).length > 0 && (
          <ul className="space-y-1">
            {transaction?.promotions?.map((promotion) => (
              <li key={promotion.promotion_id} className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-700">
                <span className="flex min-w-0 items-center gap-1.5">
                  <BadgePercent className="size-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{promotion.name}</span>
                </span>
                <span className="tabular-nums">−{formatRupiah(promotion.discount_amount)}</span>
              </li>
            ))}
          </ul>
        )}

        {transaction?.promotion_code &&
          (transaction.not_applied_promotions ?? [])
            .filter((promotion) => promotion.code === transaction.promotion_code)
            .map((promotion) => (
              <p key={promotion.id} className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200">
                Kode belum berlaku: {translatePosMessage(promotion.reason)}
              </p>
            ))}

        {transaction && items.length > 0 && (
          <dl className="space-y-1 text-sm">
            <TotalRow label="Subtotal" value={formatRupiah(transaction.subtotal)} />
            {transaction.discount_amount > 0 && <TotalRow label="Diskon" value={`−${formatRupiah(transaction.discount_amount)}`} tone="discount" />}
            {transaction.service_charge > 0 && <TotalRow label={`Layanan ${transaction.service_charge_percent}%`} value={formatRupiah(transaction.service_charge)} />}
            {transaction.tax_amount > 0 && <TotalRow label={`Pajak ${transaction.tax_percent}%`} value={formatRupiah(transaction.tax_amount)} />}
            {transaction.rounding_amount !== 0 && <TotalRow label="Pembulatan" value={formatRupiah(transaction.rounding_amount)} />}
          </dl>
        )}

        {transaction?.status === "PENDING_PAYMENT" && (
          <p className="rounded-lg bg-amber-100 px-3 py-2 text-center text-xs font-semibold text-amber-900">Menunggu pembayaran</p>
        )}

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Batalkan pesanan"
            disabled={!transaction || isBusy}
            onClick={onDiscard}
            className="size-16 shrink-0 rounded-2xl text-red-600 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="size-6" aria-hidden="true" />
          </Button>
          <Button
            onClick={onPay}
            disabled={!canCheckout || items.length === 0 || isBusy || (isDraft && needsTable)}
            className="h-16 flex-1 justify-between gap-3 rounded-2xl px-5 text-lg font-extrabold shadow-brand disabled:shadow-none"
          >
            <span className="flex items-center gap-2">
              {isBusy ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Wallet className="size-5" aria-hidden="true" />}
              {needsTable && isDraft ? "Pilih meja dulu" : "Bayar"}
            </span>
            <span className="tabular-nums">{formatRupiah(transaction?.grand_total ?? 0)}</span>
          </Button>
        </div>
      </div>
    </aside>
  )
}

function TotalRow({ label, value, tone }: { label: string; value: string; tone?: "discount" }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold tabular-nums", tone === "discount" ? "text-emerald-700" : "text-foreground")}>{value}</dd>
    </div>
  )
}

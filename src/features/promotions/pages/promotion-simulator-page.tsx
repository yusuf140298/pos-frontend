import { useState } from "react"
import { BadgeCheck, BadgeX, Calculator, CircleAlert, Loader2, Minus, Plus, ShoppingBasket, TicketPercent, Trash2, UtensilsCrossed } from "lucide-react"
import { toast } from "sonner"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { MenuThumbnail } from "@/features/menus/components/menu-list-ui"
import { AvailablePromotions } from "@/features/promotions/components/available-promotions"
import { MenuPicker } from "@/features/promotions/components/menu-picker"
import { PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { describePromotionError, translateReason } from "@/features/promotions/lib/promotion-errors"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuService } from "@/services/menu.service"
import { promotionService } from "@/services/promotion.service"
import { isApiError } from "@/types/api"
import type { Menu, MenuOptionGroup } from "@/types/menu"
import type { CartLineInput, PromotionCalculation, PromotionCodeValidation } from "@/types/promotion"

interface CartLine {
  key: string
  /** Menu detail with its option groups and options. */
  menu: Menu
  quantity: number
  options: number[]
}

let lineCounter = 0

/** Groups and options a cashier can choose for a menu (active only). */
function selectableGroups(menu: Menu): MenuOptionGroup[] {
  return (menu.option_groups ?? []).filter((group) => group.is_active && (group.options ?? []).some((option) => option.is_active))
}

/** Preselect the first options of required groups so the line is orderable right away. */
function defaultOptions(menu: Menu): number[] {
  return selectableGroups(menu).flatMap((group) =>
    group.is_required
      ? (group.options ?? [])
          .filter((option) => option.is_active)
          .slice(0, group.min_select)
          .map((option) => option.id)
      : [],
  )
}

/**
 * Tries the promotion engine with a sample cart, exactly as the POS will: prices, eligibility,
 * schedules and stacking come from the server. Nothing is recorded.
 */
export default function PromotionSimulatorPage() {
  const [lines, setLines] = useState<CartLine[]>([])
  const [code, setCode] = useState("")
  const [isAdding, setIsAdding] = useState(false)
  const [isCalculating, setIsCalculating] = useState(false)
  const [result, setResult] = useState<{ calculation: PromotionCalculation; validation: PromotionCodeValidation | null } | null>(null)
  const [lineErrors, setLineErrors] = useState<Record<number, string>>({})
  const [error, setError] = useState<string | null>(null)

  const changeLines = (next: CartLine[]) => {
    setLines(next)
    setResult(null)
    setLineErrors({})
  }

  const addMenu = async (picked: Menu) => {
    setIsAdding(true)

    try {
      const menu = await menuService.get(picked.id)
      lineCounter += 1
      changeLines([...lines, { key: `line-${lineCounter}`, menu, quantity: 1, options: defaultOptions(menu) }])
    } catch (addError) {
      toast.error("Menu gagal ditambahkan", { description: describePromotionError(addError, "Silakan coba lagi.") })
    } finally {
      setIsAdding(false)
    }
  }

  const toggleOption = (line: CartLine, group: MenuOptionGroup, optionId: number) => {
    const groupOptionIds = new Set((group.options ?? []).map((option) => option.id))
    const chosenInGroup = line.options.filter((id) => groupOptionIds.has(id))
    let options: number[]

    if (line.options.includes(optionId)) {
      options = line.options.filter((id) => id !== optionId)
    } else if (group.max_select === 1) {
      options = [...line.options.filter((id) => !groupOptionIds.has(id)), optionId]
    } else if (group.max_select !== null && chosenInGroup.length >= group.max_select) {
      return
    } else {
      options = [...line.options, optionId]
    }

    changeLines(lines.map((row) => (row.key === line.key ? { ...row, options } : row)))
  }

  const calculate = async () => {
    setIsCalculating(true)
    setError(null)
    setLineErrors({})

    const items: CartLineInput[] = lines.map((line) => ({ menu_id: line.menu.id, quantity: line.quantity, ...(line.options.length > 0 && { options: line.options }) }))
    const promotionCode = code.trim().toUpperCase()

    try {
      if (promotionCode !== "") {
        const validation = await promotionService.validateCode(items, promotionCode)
        setResult({ calculation: validation.calculation, validation })
      } else {
        setResult({ calculation: await promotionService.calculate(items, null), validation: null })
      }
    } catch (calculateError) {
      setResult(null)

      if (isApiError(calculateError) && calculateError.status === 422) {
        const errors: Record<number, string> = {}

        for (const [key, messages] of Object.entries(calculateError.errors)) {
          const match = /^items\.(\d+)/.exec(key)

          if (match) {
            errors[Number(match[1])] ??= translateReason(messages[0] ?? "")
          }
        }

        setLineErrors(errors)
        setError(Object.keys(errors).length > 0 ? "Ada menu di pesanan yang tidak bisa dipesan. Periksa baris yang ditandai." : calculateError.message)
      } else {
        setError(describePromotionError(calculateError, "Perhitungan gagal. Silakan coba lagi."))
      }
    } finally {
      setIsCalculating(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promosi"
        title="Simulasi Promo"
        description="Coba promosi dengan contoh pesanan sebelum dipakai di kasir. Harga dan aturan dihitung oleh server; tidak ada transaksi yang tercatat."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <section aria-label="Contoh pesanan" className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2">
            <ShoppingBasket className="size-5 text-brand" aria-hidden="true" />
            <h2 className="font-semibold text-foreground">Contoh pesanan</h2>
          </div>

          <div className="relative">
            <MenuPicker label="Tambah menu ke pesanan" placeholder="Tambah menu ke pesanan…" availableOnly disabled={isAdding} onSelect={(menu) => void addMenu(menu)} />
            {isAdding && <p className="mt-1 text-xs text-muted-foreground">Memuat pilihan menu…</p>}
          </div>

          {lines.length === 0 ? (
            <EmptyState icon={UtensilsCrossed} title="Pesanan masih kosong" description="Tambahkan menu untuk melihat promosi yang berlaku." className="py-10" />
          ) : (
            <ul className="space-y-3">
              {lines.map((line, index) => (
                <li key={line.key} className={cn("space-y-3 rounded-xl border p-3.5", lineErrors[index] ? "border-red-300 bg-red-50/40" : "border-border")}>
                  <div className="flex items-center gap-3">
                    <MenuThumbnail src={line.menu.image_url} icon={UtensilsCrossed} className="size-10" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-foreground">{line.menu.name}</p>
                      <p className="text-xs text-muted-foreground">{formatRupiah(line.menu.price)}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Kurangi ${line.menu.name}`}
                        disabled={line.quantity <= 1}
                        onClick={() => changeLines(lines.map((row) => (row.key === line.key ? { ...row, quantity: row.quantity - 1 } : row)))}
                        className="size-8 rounded-lg"
                      >
                        <Minus className="size-3.5" aria-hidden="true" />
                      </Button>
                      <span className="w-8 text-center font-semibold tabular-nums" aria-label={`Jumlah ${line.menu.name}`}>
                        {line.quantity}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={`Tambah ${line.menu.name}`}
                        disabled={line.quantity >= 1000}
                        onClick={() => changeLines(lines.map((row) => (row.key === line.key ? { ...row, quantity: row.quantity + 1 } : row)))}
                        className="size-8 rounded-lg"
                      >
                        <Plus className="size-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Hapus ${line.menu.name}`}
                      onClick={() => changeLines(lines.filter((row) => row.key !== line.key))}
                      className="size-8 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </div>

                  {selectableGroups(line.menu).map((group) => (
                    <div key={group.id} className="space-y-1.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        {group.name}
                        {group.is_required && <span className="text-red-600"> · wajib</span>}
                        {group.max_select !== null && ` · maks. ${group.max_select}`}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {(group.options ?? [])
                          .filter((option) => option.is_active)
                          .map((option) => {
                            const isChosen = line.options.includes(option.id)

                            return (
                              <button
                                key={option.id}
                                type="button"
                                aria-pressed={isChosen}
                                onClick={() => toggleOption(line, group, option.id)}
                                className={cn(
                                  "rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition-colors outline-none ring-inset focus-visible:ring-2 focus-visible:ring-ring",
                                  isChosen ? "bg-brand-light text-brand-dark ring-brand-soft" : "bg-card text-muted-foreground ring-border hover:bg-muted",
                                )}
                              >
                                {option.name}
                                {option.additional_price > 0 && ` +${formatRupiah(option.additional_price)}`}
                              </button>
                            )
                          })}
                      </div>
                    </div>
                  ))}

                  {lineErrors[index] && (
                    <p className="flex items-center gap-1.5 text-xs text-red-700">
                      <CircleAlert className="size-3.5" aria-hidden="true" />
                      {lineErrors[index]}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <label htmlFor="simulator-code" className="text-sm font-medium text-foreground">
                Kode promo <span className="font-normal text-muted-foreground">(opsional)</span>
              </label>
              <div className="relative">
                <TicketPercent className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  id="simulator-code"
                  value={code}
                  onChange={(event) => {
                    setCode(event.target.value.toUpperCase())
                    setResult(null)
                  }}
                  placeholder="Mis. HEMAT20"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={50}
                  className="h-11 rounded-xl pl-10 font-mono uppercase"
                />
              </div>
            </div>
            <Button onClick={() => void calculate()} disabled={lines.length === 0 || isCalculating} className="h-11 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
              {isCalculating ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Calculator className="size-4" aria-hidden="true" />}
              Hitung promo
            </Button>
          </div>

          {error && (
            <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </section>

        <div className="space-y-6">
          <ResultPanel result={result} />
          <AvailablePromotions
            activeCode={code.trim().toUpperCase()}
            onUseCode={(promotionCode) => {
              setCode(promotionCode)
              setResult(null)
            }}
          />
        </div>
      </div>
    </div>
  )
}

function ResultPanel({ result }: { result: { calculation: PromotionCalculation; validation: PromotionCodeValidation | null } | null }) {
  if (!result) {
    return (
      <section aria-label="Hasil perhitungan" className="rounded-2xl border border-dashed border-border bg-card/60">
        <EmptyState icon={Calculator} title="Belum dihitung" description="Susun pesanan lalu tekan Hitung promo." className="py-16" />
      </section>
    )
  }

  const { calculation, validation } = result

  return (
    <section aria-label="Hasil perhitungan" aria-live="polite" className="space-y-4">
      {validation && (
        <div className={cn("flex gap-3 rounded-2xl border p-4", validation.valid ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50")}>
          {validation.valid ? <BadgeCheck className="size-5 shrink-0 text-emerald-600" aria-hidden="true" /> : <BadgeX className="size-5 shrink-0 text-red-600" aria-hidden="true" />}
          <div className="min-w-0 text-sm">
            <p className={cn("font-semibold", validation.valid ? "text-emerald-800" : "text-red-800")}>
              Kode <span className="font-mono">{validation.promotion_code}</span> {validation.valid ? "berlaku" : "tidak berlaku"}
            </p>
            <p className={validation.valid ? "text-emerald-700" : "text-red-700"}>
              {validation.valid ? `${validation.promotion?.name} · potongan ${formatRupiah(validation.discount)}` : translateReason(validation.reason ?? "")}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <dl className="space-y-2 text-sm">
          <Row label="Subtotal" value={formatRupiah(calculation.subtotal)} />
          <Row label="Diskon menu" value={calculation.item_discount > 0 ? `−${formatRupiah(calculation.item_discount)}` : "—"} tone="discount" />
          <Row label="Diskon transaksi" value={calculation.order_discount > 0 ? `−${formatRupiah(calculation.order_discount)}` : "—"} tone="discount" />
          <div className="border-t border-border pt-2">
            <Row label="Total bayar" value={formatRupiah(calculation.total)} emphasize />
          </div>
        </dl>
        {calculation.total_discount > 0 && <p className="mt-2 text-right text-xs font-medium text-emerald-700">Hemat {formatRupiah(calculation.total_discount)}</p>}
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-soft">
        <h3 className="border-b border-border px-5 py-3 text-sm font-semibold text-foreground">Rincian per menu</h3>
        <ul className="divide-y divide-border">
          {calculation.items.map((line) => (
            <li key={line.line} className="space-y-1 px-5 py-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="min-w-0 font-medium text-foreground">
                  {line.menu.name} <span className="text-muted-foreground">×{line.quantity}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums">{formatRupiah(line.total)}</span>
              </div>
              {line.options.length > 0 && <p className="text-xs text-muted-foreground">{line.options.map((option) => option.name).join(", ")}</p>}
              <p className="text-xs text-muted-foreground">
                {formatRupiah(line.unit_price)} / porsi · subtotal {formatRupiah(line.subtotal)}
              </p>
              {line.promotions.map((promotion) => (
                <p key={promotion.promotion_id} className="text-xs font-medium text-emerald-700">
                  {promotion.name} ({promotion.quantity} porsi): −{formatRupiah(promotion.discount)}
                </p>
              ))}
              {line.order_discount > 0 && <p className="text-xs font-medium text-emerald-700">Bagian diskon transaksi: −{formatRupiah(line.order_discount)}</p>}
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-soft">
        <h3 className="border-b border-border px-5 py-3 text-sm font-semibold text-foreground">Promosi berlaku ({calculation.applied_promotions.length})</h3>
        {calculation.applied_promotions.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">
            Tidak ada promosi yang berlaku untuk pesanan ini.
            {!validation && " Promo berkode hanya dihitung bila kodenya dimasukkan; lihat daftar Promo tersedia sekarang."}
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {calculation.applied_promotions.map((promotion) => (
              <li key={promotion.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-medium text-foreground">{promotion.name}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    <PromotionTypeBadge type={promotion.promotion_type} />
                    {promotion.times_applied > 1 && <span>{promotion.times_applied}× berlaku</span>}
                  </div>
                </div>
                <span className="shrink-0 font-semibold text-emerald-700 tabular-nums">−{formatRupiah(promotion.discount)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {calculation.not_applied_promotions.length > 0 && (
        <div className="rounded-2xl border border-border bg-card shadow-soft">
          <h3 className="border-b border-border px-5 py-3 text-sm font-semibold text-foreground">Tidak berlaku ({calculation.not_applied_promotions.length})</h3>
          <ul className="divide-y divide-border">
            {calculation.not_applied_promotions.map((promotion) => (
              <li key={promotion.id} className="px-5 py-3 text-sm">
                <p className="font-medium text-foreground">
                  {promotion.name} {promotion.code && <span className="font-mono text-xs text-muted-foreground">{promotion.code}</span>}
                </p>
                <p className="text-xs text-muted-foreground">{translateReason(promotion.reason)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

function Row({ label, value, tone, emphasize = false }: { label: string; value: string; tone?: "discount"; emphasize?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className={cn(emphasize ? "font-semibold text-foreground" : "text-muted-foreground")}>{label}</dt>
      <dd className={cn("tabular-nums", emphasize ? "text-xl font-semibold text-foreground" : tone === "discount" ? "font-medium text-emerald-700" : "font-medium text-foreground")}>{value}</dd>
    </div>
  )
}

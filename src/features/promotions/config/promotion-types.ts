import { BadgePercent, Gift, Package2, ReceiptText, type LucideIcon } from "lucide-react"

import { formatRupiah } from "@/lib/currency"
import type { Promotion, PromotionConditionType, PromotionType } from "@/types/promotion"

interface PromotionTypeDefinition {
  value: PromotionType
  /** Same wording as App\Enums\PromotionType::label(). */
  label: string
  description: string
  example: string
  icon: LucideIcon
  badgeClassName: string
}

export const promotionTypes: PromotionTypeDefinition[] = [
  {
    value: "DISCOUNT",
    label: "Diskon menu",
    description: "Potongan harga untuk menu tertentu.",
    example: "Nasi Goreng diskon 20%",
    icon: BadgePercent,
    badgeClassName: "bg-orange-50 text-orange-700 ring-orange-200",
  },
  {
    value: "BOGO",
    label: "Beli X gratis Y",
    description: "Beli sejumlah menu, dapat menu lain gratis.",
    example: "Beli 2 Es Teh gratis 1",
    icon: Gift,
    badgeClassName: "bg-pink-50 text-pink-700 ring-pink-200",
  },
  {
    value: "BUNDLE",
    label: "Paket hemat",
    description: "Beberapa menu dijual bersama dengan harga paket.",
    example: "Nasi Goreng + Es Teh Rp 30.000",
    icon: Package2,
    badgeClassName: "bg-violet-50 text-violet-700 ring-violet-200",
  },
  {
    value: "ORDER_DISCOUNT",
    label: "Diskon transaksi",
    description: "Potongan untuk total belanja.",
    example: "Diskon 10% min. belanja Rp 100.000",
    icon: ReceiptText,
    badgeClassName: "bg-sky-50 text-sky-700 ring-sky-200",
  },
]

export function promotionTypeDefinition(type: PromotionType): PromotionTypeDefinition {
  return promotionTypes.find((definition) => definition.value === type) ?? promotionTypes[0]
}

export function isPromotionType(value: string | null): value is PromotionType {
  return promotionTypes.some((definition) => definition.value === value)
}

/** Types whose settings use discount_type + discount_value. */
export function usesDiscountValue(type: PromotionType): boolean {
  return type === "DISCOUNT" || type === "ORDER_DISCOUNT"
}

interface ConditionTypeDefinition {
  value: PromotionConditionType
  label: string
  operator: "GTE" | "EQ"
  /** How the value is entered. */
  input: "amount" | "count" | "menu" | "category"
}

export const conditionTypes: ConditionTypeDefinition[] = [
  { value: "MINIMUM_ORDER_AMOUNT", label: "Minimal total belanja", operator: "GTE", input: "amount" },
  { value: "MINIMUM_ITEM_QUANTITY", label: "Minimal jumlah item", operator: "GTE", input: "count" },
  { value: "MENU_REQUIRED", label: "Wajib ada menu", operator: "EQ", input: "menu" },
  { value: "CATEGORY_REQUIRED", label: "Wajib ada menu dari kategori", operator: "EQ", input: "category" },
]

export function conditionTypeDefinition(type: PromotionConditionType): ConditionTypeDefinition {
  return conditionTypes.find((definition) => definition.value === type) ?? conditionTypes[0]
}

/** ISO weekday 1–7. */
export const weekdays = [
  { value: 1, label: "Senin", short: "Sen" },
  { value: 2, label: "Selasa", short: "Sel" },
  { value: 3, label: "Rabu", short: "Rab" },
  { value: 4, label: "Kamis", short: "Kam" },
  { value: 5, label: "Jumat", short: "Jum" },
  { value: 6, label: "Sabtu", short: "Sab" },
  { value: 7, label: "Minggu", short: "Min" },
]

export function weekdayLabel(day: number): string {
  return weekdays.find((weekday) => weekday.value === day)?.label ?? `Hari ${day}`
}

/** One-line benefit: "Diskon 20% (maks. Rp 15.000)", "Beli 2 gratis 1", "Harga paket Rp 30.000". */
export function describeBenefit(promotion: Pick<Promotion, "promotion_type" | "discount_type" | "discount_value" | "maximum_discount" | "bundle_price" | "minimum_purchase" | "items">): string {
  const minimum = promotion.minimum_purchase ? ` · min. belanja ${formatRupiah(promotion.minimum_purchase)}` : ""

  switch (promotion.promotion_type) {
    case "DISCOUNT":
    case "ORDER_DISCOUNT": {
      const value =
        promotion.discount_type === "PERCENTAGE"
          ? `${Number(promotion.discount_value ?? 0).toLocaleString("id-ID")}%`
          : formatRupiah(promotion.discount_value ?? 0)
      const cap = promotion.discount_type === "PERCENTAGE" && promotion.maximum_discount ? ` (maks. ${formatRupiah(promotion.maximum_discount)})` : ""
      const scope = promotion.promotion_type === "DISCOUNT" && promotion.discount_type === "FIXED" ? " per porsi" : ""

      return `Diskon ${value}${scope}${cap}${minimum}`
    }
    case "BOGO": {
      const buy = promotion.items?.find((item) => item.item_role === "BUY")?.quantity ?? 1
      const get = promotion.items?.find((item) => item.item_role === "GET")?.quantity ?? 1

      return `Beli ${buy} gratis ${get}${minimum}`
    }
    case "BUNDLE":
      return `Harga paket ${formatRupiah(promotion.bundle_price ?? 0)}${minimum}`
  }
}

export type PeriodState = "scheduled" | "running" | "ended"

export function periodState(promotion: Pick<Promotion, "start_at" | "end_at">, now: Date = new Date()): PeriodState {
  if (promotion.start_at && new Date(promotion.start_at) > now) {
    return "scheduled"
  }

  return promotion.end_at && new Date(promotion.end_at) < now ? "ended" : "running"
}

export const periodStates: Record<PeriodState, { label: string; className: string }> = {
  scheduled: { label: "Terjadwal", className: "bg-sky-50 text-sky-700 ring-sky-200" },
  running: { label: "Berjalan", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  ended: { label: "Berakhir", className: "bg-stone-100 text-stone-600 ring-stone-200" },
}

const periodFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" })
const periodTimeFormatter = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })

/** "1 Des 2026 – 31 Des 2026" (with times when a bound is not midnight / end of day). */
export function formatPromotionPeriod(startAt: string | null, endAt: string | null): string {
  const format = (value: string, isEnd: boolean) => {
    const date = new Date(value)
    const isWholeDay = isEnd ? date.getHours() === 23 && date.getMinutes() === 59 : date.getHours() === 0 && date.getMinutes() === 0

    return (isWholeDay ? periodFormatter : periodTimeFormatter).format(date)
  }

  return `${startAt ? format(startAt, false) : "—"} – ${endAt ? format(endAt, true) : "—"}`
}

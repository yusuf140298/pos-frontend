import { dateTimeLocalToIso, toDateTimeLocalValue } from "@/features/inventory/lib/inventory-format"
import { conditionTypeDefinition, usesDiscountValue } from "@/features/promotions/config/promotion-types"
import { decimalToRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import type { DiscountType, Promotion, PromotionConditionType, PromotionPayload, PromotionType } from "@/types/promotion"

/** StoreMenuCategoryRequest::CODE_REGEX (codes are uppercased first). */
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]*$/
/** StoreMenuRequest::MAX_PRICE */
const MAX_AMOUNT = 9_999_999_999_999.99
const MAX_LIMIT = 100_000_000

export interface MenuRef {
  id: number
  code: string
  name: string
  price: number
  is_active?: boolean
  is_available?: boolean
}

export interface ItemDraft {
  key: string
  menu: MenuRef
  /** Only used for bundle items; BOGO uses the shared buy / get quantities. */
  quantity: string
}

export interface ConditionDraft {
  key: string
  type: PromotionConditionType
  /** Amount (Indonesian format), count, menu id or category id. */
  value: string
}

export interface ScheduleDraft {
  key: string
  day: number
  start: string
  end: string
}

/** Everything the promotion form edits, as typed by the user. */
export interface PromotionDraft {
  name: string
  code: string
  description: string
  type: PromotionType
  discountType: DiscountType
  discountValue: string
  maximumDiscount: string
  bundlePrice: string
  minimumPurchase: string
  buyItems: ItemDraft[]
  getItems: ItemDraft[]
  bundleItems: ItemDraft[]
  buyQuantity: string
  getQuantity: string
  startAt: string
  endAt: string
  schedules: ScheduleDraft[]
  conditions: ConditionDraft[]
  usageLimit: string
  usageLimitPerCustomer: string
  priority: string
  allowStacking: boolean
  isActive: boolean
}

/** Field errors keyed like the API (e.g. "discount_value", "items", "conditions.0.value"). */
export type DraftErrors = Record<string, string>

let keyCounter = 0

export function newKey(): string {
  keyCounter += 1

  return `draft-${keyCounter}`
}

function startOfToday(): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)

  return toDateTimeLocalValue(date)
}

function endOfMonth(): string {
  const date = new Date()
  const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59)

  return toDateTimeLocalValue(end)
}

const amountInput = (value: number | null) => (value === null ? "" : decimalToRupiahInput(value))

export function emptyDraft(): PromotionDraft {
  return {
    name: "",
    code: "",
    description: "",
    type: "DISCOUNT",
    discountType: "PERCENTAGE",
    discountValue: "",
    maximumDiscount: "",
    bundlePrice: "",
    minimumPurchase: "",
    buyItems: [],
    getItems: [],
    bundleItems: [],
    buyQuantity: "1",
    getQuantity: "1",
    startAt: startOfToday(),
    endAt: endOfMonth(),
    schedules: [],
    conditions: [],
    usageLimit: "",
    usageLimitPerCustomer: "",
    priority: "0",
    allowStacking: false,
    isActive: true,
  }
}

export function toDraft(promotion: Promotion): PromotionDraft {
  const items = promotion.items ?? []
  const itemDraft = (item: (typeof items)[number]): ItemDraft => ({
    key: newKey(),
    menu: item.menu ?? { id: item.menu_id, code: `#${item.menu_id}`, name: `Menu #${item.menu_id}`, price: 0 },
    quantity: String(item.quantity),
  })

  return {
    name: promotion.name,
    code: promotion.code ?? "",
    description: promotion.description ?? "",
    type: promotion.promotion_type,
    discountType: promotion.discount_type ?? "PERCENTAGE",
    discountValue: amountInput(promotion.discount_value),
    maximumDiscount: amountInput(promotion.maximum_discount),
    bundlePrice: amountInput(promotion.bundle_price),
    minimumPurchase: amountInput(promotion.minimum_purchase),
    buyItems: items.filter((item) => item.item_role === "BUY").map(itemDraft),
    getItems: items.filter((item) => item.item_role === "GET").map(itemDraft),
    bundleItems: items.filter((item) => item.item_role === "BUNDLE").map(itemDraft),
    buyQuantity: String(items.find((item) => item.item_role === "BUY")?.quantity ?? 1),
    getQuantity: String(items.find((item) => item.item_role === "GET")?.quantity ?? 1),
    startAt: promotion.start_at ? toDateTimeLocalValue(new Date(promotion.start_at)) : startOfToday(),
    endAt: promotion.end_at ? toDateTimeLocalValue(new Date(promotion.end_at)) : endOfMonth(),
    schedules: (promotion.schedules ?? []).map((schedule) => ({ key: newKey(), day: schedule.day_of_week, start: schedule.start_time, end: schedule.end_time })),
    conditions: (promotion.conditions ?? []).map((condition) => ({
      key: newKey(),
      type: condition.condition_type,
      value: condition.condition_type === "MINIMUM_ORDER_AMOUNT" ? decimalToRupiahInput(Number(condition.value)) : condition.value,
    })),
    usageLimit: promotion.usage_limit === null ? "" : String(promotion.usage_limit),
    usageLimitPerCustomer: promotion.usage_limit_per_customer === null ? "" : String(promotion.usage_limit_per_customer),
    priority: String(promotion.priority),
    allowStacking: promotion.allow_stacking,
    isActive: promotion.is_active,
  }
}

/** Comparable snapshot of a draft (keys ignored), for the unsaved-changes check. */
export function draftSignature(draft: PromotionDraft): string {
  return JSON.stringify(draft, (field, value: unknown) => {
    if (field === "key") {
      return undefined
    }

    return field === "menu" ? (value as MenuRef).id : value
  })
}

const amount = (value: string) => Number(rupiahInputToDecimal(value))
const isWholeNumber = (value: string) => /^\d+$/.test(value)

/** Mirrors StorePromotionRequest so most mistakes are caught before sending. */
export function validateDraft(draft: PromotionDraft): DraftErrors {
  const errors: DraftErrors = {}
  const code = draft.code.trim().toUpperCase()

  if (draft.name.trim() === "") {
    errors.name = "Nama promosi wajib diisi."
  } else if (draft.name.trim().length > 150) {
    errors.name = "Nama maksimal 150 karakter."
  }

  if (code !== "" && !CODE_PATTERN.test(code)) {
    errors.code = "Kode hanya boleh huruf, angka, tanda hubung, dan garis bawah tanpa spasi."
  }

  if (draft.startAt === "") {
    errors.start_at = "Isi tanggal mulai."
  }

  if (draft.endAt === "") {
    errors.end_at = "Isi tanggal selesai."
  } else if (draft.startAt !== "" && draft.endAt < draft.startAt) {
    errors.end_at = "Tanggal selesai tidak boleh sebelum tanggal mulai."
  }

  if (usesDiscountValue(draft.type)) {
    const value = amount(draft.discountValue)

    if (draft.discountValue === "" || !(value > 0)) {
      errors.discount_value = "Isi besar potongan lebih dari 0."
    } else if (draft.discountType === "PERCENTAGE" && value > 100) {
      errors.discount_value = "Potongan persen maksimal 100%."
    } else if (value > MAX_AMOUNT) {
      errors.discount_value = "Nominal terlalu besar."
    }

    if (draft.maximumDiscount !== "" && !(amount(draft.maximumDiscount) > 0)) {
      errors.maximum_discount = "Isi lebih dari 0, atau kosongkan."
    }
  }

  if (draft.type === "BUNDLE" && (draft.bundlePrice === "" || !(amount(draft.bundlePrice) >= 0))) {
    errors.bundle_price = "Isi harga paket."
  }

  if (draft.minimumPurchase !== "" && !(amount(draft.minimumPurchase) >= 0)) {
    errors.minimum_purchase = "Nominal tidak valid."
  }

  if (draft.type === "DISCOUNT" && draft.buyItems.length === 0) {
    errors.items = "Pilih minimal satu menu yang didiskon."
  }

  if (draft.type === "BOGO") {
    if (draft.buyItems.length === 0 || draft.getItems.length === 0) {
      errors.items = "Pilih minimal satu menu yang dibeli dan satu menu gratis."
    }

    if (!isWholeNumber(draft.buyQuantity) || Number(draft.buyQuantity) < 1 || Number(draft.buyQuantity) > 1000) {
      errors.buy_quantity = "Isi 1–1000."
    }

    if (!isWholeNumber(draft.getQuantity) || Number(draft.getQuantity) < 1 || Number(draft.getQuantity) > 1000) {
      errors.get_quantity = "Isi 1–1000."
    }
  }

  if (draft.type === "BUNDLE") {
    const invalid = draft.bundleItems.some((item) => !isWholeNumber(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 1000)
    const units = draft.bundleItems.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)

    if (invalid) {
      errors.items = "Jumlah tiap menu dalam paket harus 1–1000."
    } else if (units < 2) {
      errors.items = "Paket harus berisi minimal 2 porsi (misalnya 2 menu, atau 1 menu dengan jumlah 2)."
    }
  }

  draft.conditions.forEach((condition, index) => {
    const input = conditionTypeDefinition(condition.type).input
    const value = condition.value.trim()
    const valid =
      input === "amount" ? value !== "" && amount(value) >= 0 : input === "count" ? isWholeNumber(value) && Number(value) >= 1 : isWholeNumber(value) && Number(value) >= 1

    if (!valid) {
      errors[`conditions.${index}.value`] =
        input === "amount" ? "Isi nominal belanja." : input === "count" ? "Isi bilangan bulat minimal 1." : input === "menu" ? "Pilih menu." : "Pilih kategori."
    }
  })

  draft.schedules.forEach((schedule, index) => {
    if (schedule.start === "" || schedule.end === "") {
      errors[`schedules.${index}.end_time`] = "Isi jam mulai dan selesai."
    } else if (schedule.end <= schedule.start) {
      errors[`schedules.${index}.end_time`] = "Jam selesai harus setelah jam mulai."
    }
  })

  for (const [field, value] of [
    ["usage_limit", draft.usageLimit],
    ["usage_limit_per_customer", draft.usageLimitPerCustomer],
  ] as const) {
    if (value !== "" && (!isWholeNumber(value) || Number(value) < 1 || Number(value) > MAX_LIMIT)) {
      errors[field] = "Isi bilangan bulat minimal 1, atau kosongkan untuk tanpa batas."
    }
  }

  if (!isWholeNumber(draft.priority) || Number(draft.priority) > 1_000_000) {
    errors.priority = "Isi bilangan bulat 0 atau lebih."
  }

  return errors
}

const decimalOrNull = (value: string) => (value.trim() === "" ? null : rupiahInputToDecimal(value) || "0")
const integerOrNull = (value: string) => (value.trim() === "" ? null : Number(value))

/** Full payload: unused fields are sent as null so a type change clears them. */
export function toPayload(draft: PromotionDraft): PromotionPayload {
  const usesDiscount = usesDiscountValue(draft.type)
  const items: PromotionPayload["items"] =
    draft.type === "DISCOUNT"
      ? draft.buyItems.map((item) => ({ menu_id: item.menu.id, item_role: "BUY", quantity: 1 }))
      : draft.type === "BOGO"
        ? [
            ...draft.buyItems.map((item) => ({ menu_id: item.menu.id, item_role: "BUY" as const, quantity: Number(draft.buyQuantity) })),
            ...draft.getItems.map((item) => ({ menu_id: item.menu.id, item_role: "GET" as const, quantity: Number(draft.getQuantity) })),
          ]
        : draft.type === "BUNDLE"
          ? draft.bundleItems.map((item) => ({ menu_id: item.menu.id, item_role: "BUNDLE", quantity: Number(item.quantity) }))
          : []
  const endIso = dateTimeLocalToIso(draft.endAt) ?? ""

  return {
    name: draft.name.trim().replace(/\s+/g, " "),
    code: draft.code.trim() === "" ? null : draft.code.trim().toUpperCase(),
    description: draft.description.trim() === "" ? null : draft.description.trim(),
    promotion_type: draft.type,
    discount_type: usesDiscount ? draft.discountType : null,
    discount_value: usesDiscount ? decimalOrNull(draft.discountValue) : null,
    maximum_discount: usesDiscount ? decimalOrNull(draft.maximumDiscount) : null,
    bundle_price: draft.type === "BUNDLE" ? decimalOrNull(draft.bundlePrice) : null,
    minimum_purchase: decimalOrNull(draft.minimumPurchase),
    usage_limit: integerOrNull(draft.usageLimit),
    usage_limit_per_customer: integerOrNull(draft.usageLimitPerCustomer),
    priority: Number(draft.priority || 0),
    allow_stacking: draft.allowStacking,
    is_active: draft.isActive,
    start_at: dateTimeLocalToIso(draft.startAt) ?? "",
    // The end minute is inclusive: 23:59 means until 23:59:59.
    end_at: endIso.replace(/:00([+-]\d{2}:\d{2})$/, ":59$1"),
    items,
    conditions: draft.conditions.map((condition) => {
      const definition = conditionTypeDefinition(condition.type)

      return {
        condition_type: condition.type,
        operator: definition.operator,
        value: definition.input === "amount" ? rupiahInputToDecimal(condition.value) || "0" : condition.value.trim(),
      }
    }),
    schedules: draft.schedules.map((schedule) => ({ day_of_week: schedule.day, start_time: schedule.start, end_time: schedule.end })),
  }
}

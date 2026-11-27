import type { MenuType } from "@/types/menu"
import type { DiscountType, PromotionType } from "@/types/promotion"

/** App\Enums\PosOrderType */
export type PosOrderType = "DINE_IN" | "TAKE_AWAY"

/** App\Enums\PosTransactionStatus */
export type PosTransactionStatus = "DRAFT" | "PENDING_PAYMENT" | "PAID" | "PROCESSING" | "READY" | "COMPLETED" | "CANCELLED" | "REFUNDED"

/** App\Enums\PosPaymentStatus */
export type PosPaymentStatus = "UNPAID" | "PENDING" | "PAID" | "FAILED" | "EXPIRED" | "CANCELLED" | "REFUNDED" | "PARTIALLY_REFUNDED"

/** App\Enums\PosPaymentMethod */
export type PosPaymentMethod = "CASH" | "QRIS" | "DEBIT"

/** App\Enums\PosQueueStatus */
export type PosQueueStatus = "WAITING" | "CALLED" | "COMPLETED" | "CANCELLED"

export interface CatalogOption {
  id: number
  name: string
  additional_price: number
}

export interface CatalogOptionGroup {
  id: number
  name: string
  type: "ADD_ON" | "CONDIMENT"
  is_required: boolean
  min_select: number
  max_select: number | null
  options: CatalogOption[]
}

/** Promotion summary shown on catalog tiles (PosCatalogService::promotionSummary). */
export interface CatalogPromotion {
  promotion_id: number
  name: string
  code: string | null
  requires_code: boolean
  promotion_type: PromotionType
  discount_type: DiscountType | null
  discount_value: number | null
  minimum_purchase: number | null
  maximum_discount: number | null
  priority: number
  end_at: string
  /** On menu tiles: the menu's role in the promotion (BUY / GET) and its quantity. */
  item_role?: "BUY" | "GET"
  item_quantity?: number
}

/** An orderable menu with its active option groups and running promotions. */
export interface CatalogMenu {
  id: number
  code: string
  name: string
  description: string | null
  image_url: string | null
  menu_type: MenuType
  price: number
  category: { id: number; name: string }
  option_groups: CatalogOptionGroup[]
  promotions: CatalogPromotion[]
}

export interface CatalogBundle extends CatalogPromotion {
  bundle_price: number
  normal_price: number
  saving: number
  is_orderable: boolean
  items: Array<{ menu_id: number; menu_code: string; menu_name: string; image_url: string | null; quantity: number; price: number; is_orderable: boolean }>
}

export interface CatalogCategory {
  id: number
  code: string
  name: string
  image_url: string | null
  orderable_menus_count: number
}

/** GET /v1/pos/catalog data. */
export interface PosCatalog {
  categories: CatalogCategory[]
  sections: {
    REGULAR_MENUS: CatalogMenu[]
    BUNDLES: CatalogBundle[]
    PROMOTIONAL_MENUS: CatalogMenu[]
  }
  promotions: CatalogPromotion[]
}

export interface PosTransactionItemOption {
  menu_option_id: number
  group: string
  name: string
  additional_price: number
  quantity: number
}

export interface PosTransactionItem {
  id: number
  menu_id: number
  menu_code: string
  menu_name: string
  quantity: number
  unit_price: number
  option_total: number
  options: PosTransactionItemOption[]
  subtotal: number
  discount_amount: number
  total: number
  notes: string | null
}

export interface PosPayment {
  id: number
  transaction_id: number
  payment_method: PosPaymentMethod
  payment_status: PosPaymentStatus
  amount: number
  amount_received: number | null
  change_amount: number | null
  provider: string | null
  provider_reference: string | null
  payment_reference: string | null
  qris?: {
    payment_transaction_id: string | null
    qr_code_url: string | null
    qr_string: string | null
    gateway_status: string
    expires_at: string | null
  } | null
  closing_reason: string | null
  expires_at: string | null
  paid_at: string | null
  cancelled_at: string | null
  created_at: string | null
}

export interface PosQueue {
  id: number
  transaction_id: number
  queue_number: string
  queue_date: string
  queue_prefix: string
  queue_sequence: number
  order_type: PosOrderType
  queue_status: PosQueueStatus
  transaction?: { id: number; transaction_number: string | null; status: PosTransactionStatus; table: { table_number: string; area: string } | null }
  called_at: string | null
  completed_at: string | null
  cancelled_at: string | null
  created_at: string | null
}

/** PosTransactionResource. A cart is a transaction in DRAFT. */
export interface PosTransaction {
  id: number
  /** Assigned at checkout. */
  transaction_number: string | null
  status: PosTransactionStatus
  status_label: string
  payment_status: PosPaymentStatus
  order_type: PosOrderType | null
  table?: { id: number; table_number: string; name: string | null; area: { id: number; name: string } } | null
  cashier?: { id: number; name: string }
  customer_id: number | null
  promotion_code: string | null
  subtotal: number
  discount_amount: number
  service_charge_percent: number
  service_charge: number
  tax_percent: number
  tax_amount: number
  rounding_amount: number
  grand_total: number
  notes: string | null
  items_count?: number
  items?: PosTransactionItem[]
  promotions?: Array<{ promotion_id: number; code: string | null; name: string; promotion_type: PromotionType; times_applied: number; discount_amount: number }>
  not_applied_promotions?: Array<{ id: number; name: string; code: string | null; reason: string }> | null
  payments?: PosPayment[]
  queue?: PosQueue | null
  checked_out_at: string | null
  paid_at: string | null
  completed_at: string | null
  cancelled_at: string | null
  cancellation_reason: string | null
  refunded_at: string | null
  refund_reason: string | null
  created_at: string | null
  updated_at: string | null
}

export interface PaymentMethodOption {
  method: PosPaymentMethod
  label: string
  enabled: boolean
  configured?: boolean
  provider?: string | null
  requires: string[]
  settlement: string
}

/** GET /v1/pos/transactions/{id}/payment-options data. */
export interface PaymentOptions {
  transaction_id: number
  transaction_number: string | null
  status: PosTransactionStatus
  payment_status: PosPaymentStatus
  amount_due: number
  can_pay: boolean
  methods: PaymentMethodOption[]
}

/** Payment endpoints return the payment and the refreshed transaction. */
export interface PaymentResult {
  payment: PosPayment
  transaction: PosTransaction
}

export interface CartItemInput {
  menu_id: number
  quantity: number
  options: Array<{ menu_option_id: number; quantity: number }>
  notes: string | null
}

/** Receipt / order ticket: structured data plus ready-to-print monospaced lines. */
export interface PrintableDocument {
  printable: { paper: string; width: number; lines: string[] }
  [key: string]: unknown
}

export interface QueueBoard {
  date: string
  now_serving: PosQueue | null
  called: PosQueue[]
  waiting: PosQueue[]
  waiting_count: number
}

export interface PosTransactionListParams {
  search: string
  status: PosTransactionStatus | null
  start_date: string | null
  end_date: string | null
  page: number
  per_page: number
}

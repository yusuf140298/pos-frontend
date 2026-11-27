/** App\Enums\PromotionType */
export type PromotionType = "DISCOUNT" | "BOGO" | "BUNDLE" | "ORDER_DISCOUNT"

/** App\Enums\DiscountType */
export type DiscountType = "PERCENTAGE" | "FIXED"

/** App\Enums\PromotionItemRole */
export type PromotionItemRole = "BUY" | "GET" | "BUNDLE"

/** App\Enums\PromotionConditionType */
export type PromotionConditionType = "MINIMUM_ORDER_AMOUNT" | "MINIMUM_ITEM_QUANTITY" | "MENU_REQUIRED" | "CATEGORY_REQUIRED"

/** App\Enums\PromotionConditionOperator */
export type PromotionConditionOperator = "GTE" | "EQ"

export interface PromotionItem {
  id: number
  menu_id: number
  menu?: { id: number; code: string; name: string; price: number; is_active: boolean; is_available: boolean }
  item_role: PromotionItemRole
  quantity: number
  is_required: boolean
}

export interface PromotionCondition {
  id: number
  condition_type: PromotionConditionType
  operator: PromotionConditionOperator
  /** Amount, count, menu id or menu category id, as a string. */
  value: string
}

export interface PromotionSchedule {
  id: number
  /** ISO day: 1 = Monday … 7 = Sunday. */
  day_of_week: number
  /** "HH:mm", end exclusive. */
  start_time: string
  end_time: string
}

/** PromotionResource */
export interface Promotion {
  id: number
  name: string
  /** Null: applies automatically. Otherwise only when the code is entered. */
  code: string | null
  description: string | null
  promotion_type: PromotionType
  promotion_type_label: string
  discount_type: DiscountType | null
  discount_value: number | null
  bundle_price: number | null
  minimum_purchase: number | null
  maximum_discount: number | null
  usage_limit: number | null
  usage_limit_per_customer: number | null
  usage_count: number
  priority: number
  allow_stacking: boolean
  is_active: boolean
  start_at: string | null
  end_at: string | null
  items_count?: number
  usages_count?: number
  items?: PromotionItem[]
  conditions?: PromotionCondition[]
  schedules?: PromotionSchedule[]
  created_by?: { id: number; name: string }
  created_at: string | null
  updated_at: string | null
}

/** POST / PUT /v1/promotions body. Lists replace the stored ones. */
export interface PromotionPayload {
  name: string
  code: string | null
  description: string | null
  promotion_type: PromotionType
  discount_type: DiscountType | null
  discount_value: string | null
  bundle_price: string | null
  minimum_purchase: string | null
  maximum_discount: string | null
  usage_limit: number | null
  usage_limit_per_customer: number | null
  priority: number
  allow_stacking: boolean
  is_active: boolean
  /** ISO 8601 with offset. */
  start_at: string
  end_at: string
  items: Array<{ menu_id: number; item_role: PromotionItemRole; quantity: number }>
  conditions: Array<{ condition_type: PromotionConditionType; operator: PromotionConditionOperator; value: string }>
  schedules: Array<{ day_of_week: number; start_time: string; end_time: string }>
}

/** Which list endpoint: all, running now (/active) or usable now (/available). */
export type PromotionScope = "all" | "running" | "available"

export interface PromotionListParams {
  scope: PromotionScope
  search: string
  promotion_type: PromotionType | null
  is_active: boolean | null
  start_date: string | null
  end_date: string | null
  sort_by: string
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** PromotionUsageResource */
export interface PromotionUsage {
  id: number
  promotion_id: number
  transaction_id: number | null
  customer_id: number | null
  discount_amount: number
  used_at: string | null
  recorded_by?: { id: number; name: string } | null
  details?: Array<{
    id: number
    transaction_detail_id: number | null
    menu?: { id: number; code: string; name: string }
    quantity: number
    original_price: number
    discount_amount: number
    final_price: number
  }>
}

/** PromotionPerformanceResource */
export interface PromotionPerformance {
  id: number
  name: string
  code: string | null
  promotion_type: PromotionType
  is_active: boolean
  priority: number
  usages_count: number
  total_discount: number
  average_discount: number
  last_used_at: string | null
}

/** GET /v1/promotions/reports/summary */
export interface PromotionSummary {
  promotions: { total: number; active: number; running_now: number; by_type: Record<PromotionType, number> }
  usages: { count: number; total_discount: number; promotions_used: number }
  period: { start_date: string | null; end_date: string | null }
}

export interface PromotionReportFilters {
  start_date: string | null
  end_date: string | null
  promotion_type: PromotionType | null
}

/** One cart line sent to calculate / validate. Prices are always taken from the server. */
export interface CartLineInput {
  menu_id: number
  quantity: number
  options?: number[]
}

export interface CalculatedLine {
  line: number
  menu: { id: number; code: string; name: string }
  quantity: number
  base_price: number
  options: Array<{ id: number; name: string; additional_price: number }>
  unit_price: number
  subtotal: number
  item_discount: number
  order_discount: number
  total: number
  promotions: Array<{ promotion_id: number; name: string; quantity: number; discount: number }>
}

/** POST /v1/promotions/calculate data. */
export interface PromotionCalculation {
  subtotal: number
  item_discount: number
  order_discount: number
  total_discount: number
  total: number
  items: CalculatedLine[]
  applied_promotions: Array<{
    id: number
    name: string
    code: string | null
    promotion_type: PromotionType
    priority: number
    allow_stacking: boolean
    times_applied: number
    discount: number
  }>
  not_applied_promotions: Array<{ id: number; name: string; code: string | null; reason: string }>
}

/** POST /v1/promotions/validate data. */
export interface PromotionCodeValidation {
  valid: boolean
  promotion_code: string
  promotion: { id: number; name: string; promotion_type: PromotionType } | null
  discount: number
  reason: string | null
  calculation: PromotionCalculation
}

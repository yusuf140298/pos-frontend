import type { MenuEvaluation } from "@/types/menu-costing"

/** Figures of a period from the profit and loss report (POSTED journals only). */
export interface FinanceFigures {
  net_revenue: number
  cost_of_goods_sold: number
  gross_profit: number
  operating_expenses: number
  net_profit: number
}

export interface AccountBalance {
  account_id: number
  code: string
  name: string
  balance: number
}

/** GET /v1/financial/dashboard (FinancialDashboardService::summary). */
export interface FinanceDashboard {
  date: string
  timezone: string
  today: FinanceFigures
  month_to_date: FinanceFigures
  cash_and_bank: AccountBalance[]
  payment_clearing: AccountBalance[]
  inventory: AccountBalance[]
  draft_expenses: number
  missing_cost: {
    missing_cost: boolean
    message: string | null
    lines: number
    sales_amount: number
    menus: Array<{ menu_id: number; menu_name: string; cost_status: string; quantity: number; sales_amount: number }>
  }
  /** Month to date, from the sales cost snapshots; recipe health from today's recipes. */
  menu_evaluation: MenuEvaluation
}

export type Granularity = "day" | "month"

/** One bucket of GET /v1/financial/analytics/revenue-expenses. `date` for days, `month` (Y-m) for months. */
export interface RevenueExpensePoint {
  date?: string
  month?: string
  revenue: number
  expenses: number
}

/** One bucket of GET /v1/financial/analytics/profit. */
export interface ProfitPoint {
  date?: string
  month?: string
  gross_profit: number
  net_profit: number
}

/** Totals of GET /v1/financial/analytics/daily (FinancialAnalyticsService::present). Ratios are null without net revenue. */
export interface AnalyticsTotals {
  sales: number
  gross_sales: number
  discounts: number
  returns: number
  net_revenue: number
  cost_of_goods_sold: number
  gross_profit: number
  other_income: number
  operating_expenses: number
  other_expenses: number
  total_expenses: number
  net_profit: number
  food_cost_percentage: number | null
  gross_margin_percentage: number | null
}

export interface AnalyticsSeries<TPoint, TTotals> {
  granularity: Granularity
  period: { from: string; to: string }
  series: TPoint[]
  totals: TTotals
}

/** Period query shared by the financial endpoints (FinancialPeriodRequest). */
export interface FinancePeriodQuery {
  start_date?: string
  end_date?: string
  year?: number
  month?: string
  granularity?: Granularity
}

export type AccountType = "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE"
export type AccountSubtype =
  | "CASH_AND_BANK"
  | "PAYMENT_CLEARING"
  | "INVENTORY"
  | "FIXED_ASSET"
  | "OTHER_ASSET"
  | "ACCOUNTS_PAYABLE"
  | "TAX_PAYABLE"
  | "LOAN"
  | "OTHER_LIABILITY"
  | "OWNER_EQUITY"
  | "RETAINED_EARNINGS"
  | "SALES"
  | "SALES_DISCOUNT"
  | "SALES_RETURN"
  | "OTHER_INCOME"
  | "COST_OF_GOODS_SOLD"
  | "OPERATING_EXPENSE"
  | "OTHER_EXPENSE"

/** AccountResource */
export interface Account {
  id: number
  code: string
  name: string
  account_type: AccountType
  account_type_label: string
  subtype: AccountSubtype
  normal_balance: "DEBIT" | "CREDIT"
  system_key: string | null
  /** Posted to by the application: type fixed, cannot be deactivated or deleted. */
  is_system: boolean
  parent_id: number | null
  description: string | null
  is_active: boolean
}

export interface AccountPayload {
  code: string
  name: string
  subtype: AccountSubtype
  parent_id: number | null
  description: string | null
  is_active: boolean
}

export interface AccountingPeriod {
  id: number
  year: number
  month: number
  period: string
  status: "OPEN" | "CLOSED"
  closed_at: string | null
  closed_by: number | null
}

export type ExpenseTransactionType = "OPERATING_EXPENSE" | "OTHER_EXPENSE" | "ASSET_PURCHASE" | "PAYABLE_PAYMENT"
export type ExpenseStatus = "DRAFT" | "POSTED" | "CANCELLED" | "REVERSED"

/** ExpenseCategoryResource */
export interface ExpenseCategory {
  id: number
  code: string
  name: string
  transaction_type: ExpenseTransactionType
  transaction_type_label: string
  account?: { id: number; code: string; name: string }
  account_id: number
  description: string | null
  is_active: boolean
  expenses_count?: number
}

export interface ExpenseCategoryPayload {
  code: string
  name: string
  transaction_type: ExpenseTransactionType
  account_id: number
  description: string | null
  is_active: boolean
}

export interface JournalLine {
  id: number
  account: { id: number; code?: string; name?: string; account_type?: AccountType }
  description: string | null
  debit: number
  credit: number
}

/** JournalEntryResource */
export interface JournalEntry {
  id: number
  journal_number: string
  journal_date: string
  description: string
  status: "DRAFT" | "POSTED"
  source_type: string | null
  source_id: number | null
  journal_event: string | null
  reference: string | null
  total_debit: number
  total_credit: number
  lines_count?: number
  lines?: JournalLine[]
  reversal_of?: { id: number; journal_number: string } | null
  reversed_by?: { id: number; journal_number: string } | null
  posted_at: string | null
  created_at: string | null
}

export interface JournalPayload {
  journal_date: string
  description: string
  reference: string | null
  lines: Array<{ account_id: number; debit: string | null; credit: string | null; description: string | null }>
}

type AccountRef = { id: number; code: string; name: string } | null

/** ExpenseResource */
export interface Expense {
  id: number
  expense_number: string | null
  expense_date: string
  status: ExpenseStatus
  transaction_type: ExpenseTransactionType
  category?: { id: number; code: string; name: string }
  account?: AccountRef
  payment_account?: AccountRef
  amount: number
  description: string
  vendor_name: string | null
  reference: string | null
  journal?: JournalEntry | null
  reversal_journal?: { id: number; journal_number: string } | null
  reversal_reason: string | null
  posted_at: string | null
  cancelled_at: string | null
  reversed_at: string | null
  created_at: string | null
}

export interface ExpensePayload {
  expense_date: string
  expense_category_id: number
  account_id: number | null
  payment_account_id: number
  amount: string
  description: string
  vendor_name: string | null
  reference: string | null
}

/** Shared list query (FinancialListRequest). Empty values are omitted. */
export interface FinanceListParams {
  search?: string
  status?: string | null
  account_type?: AccountType | null
  subtype?: AccountSubtype | null
  transaction_type?: ExpenseTransactionType | null
  expense_category_id?: number | null
  account_id?: number | null
  source_type?: string | null
  is_active?: boolean | null
  start_date?: string | null
  end_date?: string | null
  sort_by?: string
  sort_direction?: "asc" | "desc"
  page: number
  per_page: number
}

/** A report section: its total and the accounts in it. */
export interface ReportSection {
  total: number
  accounts: Array<{ id?: number; account_id?: number; code: string; name: string; amount: number }>
}

export interface ProfitAndLossReport {
  period: { from: string; to: string }
  sales: ReportSection
  discounts: ReportSection
  returns: ReportSection
  net_revenue: number
  cost_of_goods_sold: ReportSection
  gross_profit: number
  other_income: ReportSection
  operating_expenses: ReportSection
  other_expenses: ReportSection
  net_profit: number
  warnings: FinanceDashboard["missing_cost"]
}

export interface BalanceSheetReport {
  as_of: string
  assets: ReportSection
  liabilities: ReportSection
  equity: ReportSection & { current_earnings: number; total_with_earnings: number }
  total_assets: number
  total_liabilities_and_equity: number
  validation: { balanced: boolean; difference: number }
}

export interface CashFlowReport {
  period: { from: string; to: string }
  method: string
  opening_cash: number
  activities: Record<string, { inflows: number; outflows: number; net: number; by_account_group: Array<{ subtype: AccountSubtype; inflows: number; outflows: number }> }>
  net_change: number
  closing_cash: number
  validation: { balanced: boolean; difference: number }
}

/** GET /v1/financial/reports/general-ledger: one account's POSTED lines with a running balance. */
export interface GeneralLedgerReport {
  account: { id: number; code: string; name: string; account_type: AccountType; normal_balance: "DEBIT" | "CREDIT" }
  period: { from: string; to: string }
  opening_balance: number
  total_debit: number
  total_credit: number
  closing_balance: number
  line_count: number
  lines: Array<{
    line_id: number
    journal_entry_id: number
    journal_number: string
    journal_date: string
    description: string | null
    reference: string | null
    source_type: string | null
    debit: number
    credit: number
    /** Running balance over the whole period, on the account's normal side. */
    balance: number
  }>
}

export interface TrialBalanceReport {
  period: { from: string; to: string }
  accounts: Array<{
    account_id: number
    code: string
    name: string
    account_type: AccountType
    opening_debit: number
    opening_credit: number
    debit: number
    credit: number
    closing_debit: number
    closing_credit: number
  }>
  totals: { opening_debit: number; opening_credit: number; debit: number; credit: number; closing_debit: number; closing_credit: number }
  validation: { balanced: boolean; difference: number }
}

export interface SettlementPayload {
  payment_method: "QRIS" | "DEBIT"
  settlement_date: string
  gross_amount: string
  fee_amount: string | null
  bank_account_id: number | null
  reference: string
  notes: string | null
}

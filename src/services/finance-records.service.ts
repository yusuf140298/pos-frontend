import { api } from "@/services/api"
import type { ApiPaginatedResponse, ApiSuccessResponse, PaginatedResult, PaginationMeta } from "@/types/api"
import type {
  Account,
  AccountingPeriod,
  AccountPayload,
  BalanceSheetReport,
  CashFlowReport,
  Expense,
  ExpenseCategory,
  ExpenseCategoryPayload,
  ExpensePayload,
  FinanceListParams,
  FinancePeriodQuery,
  GeneralLedgerReport,
  JournalEntry,
  JournalPayload,
  ProfitAndLossReport,
  SettlementPayload,
  TrialBalanceReport,
} from "@/types/finance"

const FINANCIAL = "/v1/financial"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

/** Drops empty values; booleans become 1 / 0. */
function query(params: object): Record<string, string | number> {
  const result: Record<string, string | number> = {}

  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") {
      continue
    }

    result[key] = typeof value === "boolean" ? (value ? 1 : 0) : (value as string | number)
  }

  return result
}

async function list<T>(path: string, params: FinanceListParams, signal?: AbortSignal): Promise<PaginatedResult<T>> {
  const response = await api.get<ApiPaginatedResponse<T>>(`${FINANCIAL}/${path}`, { ...requestOptions, signal, params: query(params) })

  return { items: response.data.data, meta: response.data.meta }
}

const get = async <T>(path: string, signal?: AbortSignal, params: object = {}) =>
  (await api.get<ApiSuccessResponse<T>>(`${FINANCIAL}/${path}`, { ...requestOptions, signal, params: query(params) })).data.data
const post = async <T>(path: string, body: object = {}) => (await api.post<ApiSuccessResponse<T>>(`${FINANCIAL}/${path}`, body, requestOptions)).data.data
const put = async <T>(path: string, body: object) => (await api.put<ApiSuccessResponse<T>>(`${FINANCIAL}/${path}`, body, requestOptions)).data.data
const remove = async <T>(path: string) => (await api.delete<ApiSuccessResponse<T>>(`${FINANCIAL}/${path}`, requestOptions)).data.data

/**
 * Financial records: chart of accounts and periods (financial_accounts.*), expenses and their
 * categories (financial_expenses.*), journals and settlements (financial_journals.*), and
 * statements (financial_reports.view). Posted journals are immutable: corrections are reversals.
 */
export const financeRecordsService = {
  accounts: {
    list: (params: FinanceListParams, signal?: AbortSignal) => list<Account>("accounts", params, signal),
    create: (payload: AccountPayload) => post<Account>("accounts", payload),
    update: (id: number, payload: Partial<AccountPayload>) => put<Account>(`accounts/${id}`, payload),
    /** 409 for system accounts or accounts with journal lines. */
    remove: (id: number) => remove<null>(`accounts/${id}`),
  },

  periods: {
    list: (signal?: AbortSignal) => get<AccountingPeriod[]>("periods", signal),
    close: (year: number, month: number) => post<AccountingPeriod>(`periods/${year}/${month}/close`),
    reopen: (year: number, month: number) => post<AccountingPeriod>(`periods/${year}/${month}/reopen`),
  },

  expenseCategories: {
    list: (params: FinanceListParams, signal?: AbortSignal) => list<ExpenseCategory>("expense-categories", params, signal),
    create: (payload: ExpenseCategoryPayload) => post<ExpenseCategory>("expense-categories", payload),
    update: (id: number, payload: Partial<ExpenseCategoryPayload>) => put<ExpenseCategory>(`expense-categories/${id}`, payload),
    remove: (id: number) => remove<null>(`expense-categories/${id}`),
  },

  expenses: {
    list: (params: FinanceListParams, signal?: AbortSignal) => list<Expense>("expenses", params, signal),
    get: (id: number, signal?: AbortSignal) => get<Expense>(`expenses/${id}`, signal),
    create: (payload: ExpensePayload) => post<Expense>("expenses", payload),
    update: (id: number, payload: Partial<ExpensePayload>) => put<Expense>(`expenses/${id}`, payload),
    /** DELETE cancels a draft (status CANCELLED); nothing is deleted. */
    cancel: (id: number) => remove<Expense>(`expenses/${id}`),
    post: (id: number) => post<Expense>(`expenses/${id}/post`),
    reverse: (id: number, reason: string) => post<Expense>(`expenses/${id}/reverse`, { reason }),
  },

  journals: {
    list: (params: FinanceListParams, signal?: AbortSignal) => list<JournalEntry>("journals", params, signal),
    get: (id: number, signal?: AbortSignal) => get<JournalEntry>(`journals/${id}`, signal),
    create: (payload: JournalPayload) => post<JournalEntry>("journals", payload),
    update: (id: number, payload: JournalPayload) => put<JournalEntry>(`journals/${id}`, payload),
    /** Only manual drafts can be deleted. */
    remove: (id: number) => remove<null>(`journals/${id}`),
    post: (id: number) => post<JournalEntry>(`journals/${id}/post`),
    reverse: (id: number, reason: string) => post<JournalEntry>(`journals/${id}/reverse`, { reason }),
  },

  /** Moves a QRIS / EDC clearing balance to the bank, recording the provider fee. Idempotent per reference. */
  settle: (payload: SettlementPayload) => post<JournalEntry>("settlements", payload),

  reports: {
    profitAndLoss: (period: FinancePeriodQuery, signal?: AbortSignal) => get<ProfitAndLossReport>("reports/profit-loss", signal, period),
    balanceSheet: (period: FinancePeriodQuery, signal?: AbortSignal) => get<BalanceSheetReport>("reports/balance-sheet", signal, period),
    cashFlow: (period: FinancePeriodQuery, signal?: AbortSignal) => get<CashFlowReport>("reports/cash-flow", signal, period),
    trialBalance: (period: FinancePeriodQuery, signal?: AbortSignal) => get<TrialBalanceReport>("reports/trial-balance", signal, period),
    /** Lines of one account, paged; the running balance is computed over the whole period by the server. */
    async generalLedger(period: FinancePeriodQuery, accountId: number, page: number, perPage: number, signal?: AbortSignal): Promise<{ report: GeneralLedgerReport; meta: PaginationMeta }> {
      const response = await api.get<ApiSuccessResponse<GeneralLedgerReport> & { meta: PaginationMeta }>(`${FINANCIAL}/reports/general-ledger`, {
        ...requestOptions,
        signal,
        params: query({ ...period, account_id: accountId, page, per_page: perPage }),
      })

      return { report: response.data.data, meta: response.data.meta }
    },
  },
}

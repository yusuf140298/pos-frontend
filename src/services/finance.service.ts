import { api } from "@/services/api"
import type { ApiSuccessResponse } from "@/types/api"
import type { AnalyticsSeries, AnalyticsTotals, FinanceDashboard, FinancePeriodQuery, ProfitPoint, RevenueExpensePoint } from "@/types/finance"

const FINANCIAL = "/v1/financial"

/** Callers show their own error messages, so the global 403 toast is skipped. */
const requestOptions = { skipErrorToast: true } as const

/**
 * Financial management (FinancialDashboardController, FinancialAnalyticsController). Figures
 * come from POSTED journals only, in the store's operating time zone. The dashboard needs
 * financial_dashboard.view; the charts financial_analytics.view.
 */
export const financeService = {
  async dashboard(signal?: AbortSignal): Promise<FinanceDashboard> {
    return (await api.get<ApiSuccessResponse<FinanceDashboard>>(`${FINANCIAL}/dashboard`, { ...requestOptions, signal })).data.data
  },

  /** Net revenue vs total expenses (COGS + operating + other), every bucket present (zeros included). */
  async revenueExpenses(query: FinancePeriodQuery, signal?: AbortSignal): Promise<AnalyticsSeries<RevenueExpensePoint, { revenue: number; expenses: number }>> {
    return (await api.get<ApiSuccessResponse<AnalyticsSeries<RevenueExpensePoint, { revenue: number; expenses: number }>>>(`${FINANCIAL}/analytics/revenue-expenses`, { ...requestOptions, signal, params: query })).data.data
  },

  /** Every P&L figure per day plus the period totals (financial_analytics.view). */
  async daily(query: FinancePeriodQuery, signal?: AbortSignal): Promise<AnalyticsSeries<AnalyticsTotals & { date: string }, AnalyticsTotals | []>> {
    return (await api.get<ApiSuccessResponse<AnalyticsSeries<AnalyticsTotals & { date: string }, AnalyticsTotals | []>>>(`${FINANCIAL}/analytics/daily`, { ...requestOptions, signal, params: query })).data.data
  },

  async profit(query: FinancePeriodQuery, signal?: AbortSignal): Promise<AnalyticsSeries<ProfitPoint, { gross_profit: number; net_profit: number }>> {
    return (await api.get<ApiSuccessResponse<AnalyticsSeries<ProfitPoint, { gross_profit: number; net_profit: number }>>>(`${FINANCIAL}/analytics/profit`, { ...requestOptions, signal, params: query })).data.data
  },
}

import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { financeRecordsService } from "@/services/finance-records.service"
import type { Account } from "@/types/finance"

const ALL_ACCOUNTS = { sort_by: "code", sort_direction: "asc", page: 1, per_page: 200 } as const

export interface AccountsState {
  status: "loading" | "success" | "error" | "forbidden"
  items: Account[]
  reload: () => void
}

/** The whole chart of accounts (needs financial_accounts.view), ordered by code. */
export function useAccounts(): AccountsState {
  const { can } = useAuth()
  const isAllowed = can("financial_accounts.view")
  const load = useCallback(async (signal: AbortSignal) => (isAllowed ? (await financeRecordsService.accounts.list({ ...ALL_ACCOUNTS }, signal)).items : []), [isAllowed])
  const { status, data, reload } = useApiResource(load)

  return { status: isAllowed ? status : "forbidden", items: data ?? [], reload: () => void reload().catch(() => undefined) }
}

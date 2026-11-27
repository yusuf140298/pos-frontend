import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { tableAreaService } from "@/services/table.service"
import type { TableArea } from "@/types/table"

/** The largest page the backend allows (per_page max:100), alphabetical. */
const ALL_AREAS = { search: "", is_active: null, sort_by: "name", sort_direction: "asc", page: 1, per_page: 100 } as const

export interface TableAreaOptions {
  status: "loading" | "success" | "error" | "forbidden"
  items: TableArea[]
  retry: () => void
}

/**
 * Areas for the table filter and form, active and inactive (inactive ones are only offered
 * when a table already uses them). Needs table_areas.view; "forbidden" otherwise.
 */
export function useTableAreaOptions(): TableAreaOptions {
  const { can } = useAuth()
  const isAllowed = can("table_areas.view")

  const load = useCallback(async (signal: AbortSignal) => (isAllowed ? (await tableAreaService.list({ ...ALL_AREAS }, signal)).items : []), [isAllowed])
  const { status, data, reload } = useApiResource(load)

  return {
    status: isAllowed ? status : "forbidden",
    items: data ?? [],
    retry: () => void reload().catch(() => undefined),
  }
}

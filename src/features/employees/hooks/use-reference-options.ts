import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { jobTitleService } from "@/services/job-title.service"
import { positionService } from "@/services/position.service"
import type { SimpleMasterDataService } from "@/services/simple-master-data.service"
import type { ApiError } from "@/types/api"
import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

/** The largest page the backend allows (Index*Request per_page max:100), sorted by name. */
const ALL_RECORDS = { search: "", status: null, page: 1, per_page: 100 }

export interface ReferenceOptions {
  status: "loading" | "success" | "error" | "forbidden"
  items: SimpleMasterDataRecord[]
  error: ApiError | null
  retry: () => void
}

function useOptions(service: SimpleMasterDataService, permission: string): ReferenceOptions {
  const { can } = useAuth()
  const isAllowed = can(permission)

  const load = useCallback(
    async (signal: AbortSignal) => (isAllowed ? (await service.list(ALL_RECORDS, signal)).items : []),
    [isAllowed, service],
  )
  const { status, data, error, reload } = useApiResource(load)

  return {
    status: isAllowed ? status : "forbidden",
    items: data ?? [],
    error,
    retry: () => void reload().catch(() => undefined),
  }
}

/**
 * Positions and job titles for the employee filters and form (active and inactive, by name).
 * Users without position.view / job_title.view get status "forbidden" and no request is sent.
 */
export function useReferenceOptions() {
  return {
    positions: useOptions(positionService, "position.view"),
    jobTitles: useOptions(jobTitleService, "job_title.view"),
  }
}

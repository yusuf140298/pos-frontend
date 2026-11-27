import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { userService } from "@/services/user.service"

export interface CreatorOption {
  id: number
  name: string
}

export interface CreatorOptions {
  status: "loading" | "success" | "error" | "forbidden"
  items: CreatorOption[]
}

const ALL_USERS = { search: "", role: null, status: null, page: 1, per_page: 100 }

/** Users for the "Dicatat oleh" filter. Needs user.view; hidden (forbidden) otherwise. */
export function useCreatorOptions(): CreatorOptions {
  const { can } = useAuth()
  const isAllowed = can("user.view")

  const load = useCallback(
    async (signal: AbortSignal): Promise<CreatorOption[]> =>
      isAllowed
        ? (await userService.list(ALL_USERS, signal)).items
            .map((user) => ({ id: user.id, name: user.name }))
            .sort((a, b) => a.name.localeCompare(b.name, "id"))
        : [],
    [isAllowed],
  )
  const { status, data } = useApiResource(load)

  return { status: isAllowed ? status : "forbidden", items: data ?? [] }
}

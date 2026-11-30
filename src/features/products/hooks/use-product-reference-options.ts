import { useCallback } from "react"

import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { categoryService, unitService } from "@/services/product-reference.service"
import type { InventoryType, ProductReferenceListParams } from "@/types/product"

/** The largest page the backend allows (per_page max:100), alphabetical. */
const ALL_RECORDS: ProductReferenceListParams = {
  search: "",
  is_active: null,
  sort_by: "name",
  sort_direction: "asc",
  page: 1,
  per_page: 100,
}

export interface ReferenceOption {
  id: number
  name: string
  /** Category code or unit abbreviation. */
  shortName: string
  isActive: boolean
  /** Categories only: which items may use it (GENERAL = both). */
  inventoryType?: InventoryType
}

export interface ProductReferenceOptions {
  status: "loading" | "success" | "error" | "forbidden"
  items: ReferenceOption[]
  retry: () => void
}

function useOptions(
  load: (signal: AbortSignal) => Promise<ReferenceOption[]>,
  permission: string,
): ProductReferenceOptions {
  const { can } = useAuth()
  const isAllowed = can(permission)

  const guardedLoad = useCallback(async (signal: AbortSignal) => (isAllowed ? load(signal) : []), [isAllowed, load])
  const { status, data, reload } = useApiResource(guardedLoad)

  return {
    status: isAllowed ? status : "forbidden",
    items: data ?? [],
    retry: () => void reload().catch(() => undefined),
  }
}

const loadCategories = async (signal: AbortSignal): Promise<ReferenceOption[]> =>
  (await categoryService.list(ALL_RECORDS, signal)).items.map((category) => ({
    id: category.id,
    name: category.name,
    shortName: category.code,
    isActive: category.is_active,
    inventoryType: category.inventory_type,
  }))

const loadUnits = async (signal: AbortSignal): Promise<ReferenceOption[]> =>
  (await unitService.list(ALL_RECORDS, signal)).items.map((unit) => ({
    id: unit.id,
    name: unit.name,
    shortName: unit.abbreviation,
    isActive: unit.is_active,
  }))

/**
 * Categories and units for the product filters and form. Users without categories.view /
 * units.view get status "forbidden" and no request is sent.
 */
export function useProductReferenceOptions() {
  return {
    categories: useOptions(loadCategories, "categories.view"),
    units: useOptions(loadUnits, "units.view"),
  }
}

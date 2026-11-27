import type { LucideIcon } from "lucide-react"

import type { SimpleMasterDataService } from "@/services/simple-master-data.service"

/**
 * Everything that differs between simple master data pages (positions, job titles):
 * API client, permissions and wording. The list, form and delete flows are shared.
 */
export interface SimpleMasterDataConfig {
  service: SimpleMasterDataService
  icon: LucideIcon
  /** Spatie permissions for the write actions (viewing is checked by the route). */
  permissions: {
    create: string
    update: string
    delete: string
  }
  /** Lowercase noun used inside sentences, e.g. "jabatan", "posisi". */
  label: string
  page: {
    title: string
    description: string
    section: string
  }
  form: {
    namePlaceholder: string
    descriptionPlaceholder: string
    createDescription: string
    editDescription: string
  }
  /** Example values for the first-run empty state, e.g. "Staff, Supervisor, atau Manager". */
  emptyExamples: string
}

/** "jabatan" → "Jabatan" */
export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("id-ID") + text.slice(1)
}

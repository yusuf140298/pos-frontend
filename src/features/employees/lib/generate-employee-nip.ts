import { employeeService } from "@/services/employee.service"

/** Digits of the running number: EMP-2026-02-14-001. */
const SEQUENCE_DIGITS = 3
/** The employee list allows at most 100 rows per page (IndexEmployeeRequest). */
const PAGE_SIZE = 100

/** "2026-02-14" → "EMP-2026-02-14-" */
export function employeeNipPrefix(joinDate: string): string {
  return `EMP-${joinDate}-`
}

export function formatEmployeeNip(joinDate: string, sequence: number): string {
  return `${employeeNipPrefix(joinDate)}${String(sequence).padStart(SEQUENCE_DIGITS, "0")}`
}

/** Running number of a NIP with this exact prefix ("EMP-2026-02-14-012" → 12), else null. */
export function sequenceOf(nip: string, prefix: string): number | null {
  if (!nip.toUpperCase().startsWith(prefix.toUpperCase())) {
    return null
  }

  const rest = nip.slice(prefix.length)

  return /^[0-9]+$/.test(rest) ? Number(rest) : null
}

export interface GeneratedEmployeeNip {
  nip: string
  sequence: number
}

/**
 * Suggests the next NIP for a join date: "EMP-<Y-m-d>-<number>", numbered per day after the
 * highest NIP already using that prefix (EMP-2026-02-14-001, -002, …). The search matches NIP
 * or name with LIKE, so the results are filtered on the exact prefix.
 *
 * The backend still enforces uniqueness: two people saving at the same moment get a 422 and the
 * form generates the next number.
 */
export async function generateEmployeeNip(joinDate: string, signal?: AbortSignal, startAfter = 0): Promise<GeneratedEmployeeNip> {
  const prefix = employeeNipPrefix(joinDate)
  let highest = startAfter
  let page = 1
  let lastPage = 1

  do {
    const { items, meta } = await employeeService.list({ search: prefix, status: null, position_id: null, job_title_id: null, sort_direction: "desc", page, per_page: PAGE_SIZE }, signal)

    for (const employee of items) {
      const sequence = sequenceOf(employee.nip, prefix)

      if (sequence !== null) {
        highest = Math.max(highest, sequence)
      }
    }

    lastPage = meta.last_page
    page++
  } while (page <= lastPage)

  const sequence = highest + 1

  return { nip: formatEmployeeNip(joinDate, sequence), sequence }
}

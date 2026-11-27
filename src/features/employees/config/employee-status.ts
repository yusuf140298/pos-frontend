import type { EmployeeStatus } from "@/types/employee"

interface EmployeeStatusDefinition {
  value: EmployeeStatus
  label: string
  description: string
  badgeClassName: string
}

/** Display metadata for App\Enums\EmployeeStatus, in form / filter order. */
export const employeeStatuses: EmployeeStatusDefinition[] = [
  {
    value: "active",
    label: "Aktif",
    description: "Bekerja dan dapat login jika memiliki akun.",
    badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  {
    value: "inactive",
    label: "Nonaktif",
    description: "Sementara tidak bekerja. Akses login ditutup.",
    badgeClassName: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  {
    value: "resigned",
    label: "Resign",
    description: "Sudah keluar dari perusahaan. Akses login ditutup.",
    badgeClassName: "bg-stone-100 text-stone-600 ring-stone-200",
  },
]

export function employeeStatusDefinition(status: EmployeeStatus): EmployeeStatusDefinition {
  return employeeStatuses.find((definition) => definition.value === status) ?? employeeStatuses[0]
}

export function isEmployeeStatus(value: string | null): value is EmployeeStatus {
  return employeeStatuses.some((definition) => definition.value === value)
}

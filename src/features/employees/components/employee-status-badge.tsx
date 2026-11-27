import { employeeStatusDefinition } from "@/features/employees/config/employee-status"
import { cn } from "@/lib/utils"
import type { EmployeeStatus } from "@/types/employee"

/** Status pill with a dot and a text label, so the meaning never depends on color alone. */
export function EmployeeStatusBadge({ status }: { status: EmployeeStatus }) {
  const { label, badgeClassName } = employeeStatusDefinition(status)

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        badgeClassName,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  )
}

import { cn } from "@/lib/utils"
import type { ActiveStatus } from "@/types/simple-master-data"

const statusStyles: Record<ActiveStatus, { label: string; className: string }> = {
  active: { label: "Aktif", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  inactive: { label: "Nonaktif", className: "bg-stone-100 text-stone-600 ring-stone-200" },
}

/** Status pill with a dot and a text label, so the meaning never depends on color alone. */
export function ActiveStatusBadge({ status }: { status: ActiveStatus }) {
  const { label, className } = statusStyles[status]

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        className,
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70" />
      {label}
    </span>
  )
}

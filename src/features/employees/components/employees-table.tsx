import { MoveHorizontal, Pencil, Trash2, UserCheck } from "lucide-react"
import { Link } from "react-router-dom"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { EmployeeStatusBadge } from "@/features/employees/components/employee-status-badge"
import { formatCalendarDate, formatPhone } from "@/lib/format"
import { useHorizontalScrollEdges } from "@/hooks/use-horizontal-scroll-edges"
import { cn } from "@/lib/utils"
import type { Employee } from "@/types/employee"

function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  )
}

interface EmployeesTableProps {
  items: Employee[]
  canUpdate: boolean
  canDelete: boolean
  /** Query string of the list (e.g. "?status=active"), carried to the edit page and back. */
  listSearch: string
  onDelete: (employee: Employee) => void
  highlightedId: number | null
}

const headClassName = "h-11 bg-stone-50 text-xs font-semibold tracking-wide whitespace-nowrap text-muted-foreground uppercase"
/** Sticky cells need an opaque background that follows the row hover color. */
const stickyCellClassName = "sticky z-10 bg-card transition-colors group-hover/row:bg-stone-50"

/**
 * Wide employee table that scrolls horizontally on every screen size. The employee column
 * stays pinned on the left and the actions on the right; their shadows appear only while
 * there is hidden content on that side.
 */
export function EmployeesTable({ items, canUpdate, canDelete, listSearch, onDelete, highlightedId }: EmployeesTableProps) {
  const { ref, isAtStart, isAtEnd } = useHorizontalScrollEdges()
  const hasActions = canUpdate || canDelete

  return (
    <div>
      <div className="relative">
        <div
          ref={ref}
          role="region"
          aria-label="Tabel karyawan, dapat digeser ke samping"
          tabIndex={0}
          className="overflow-x-auto overscroll-x-contain outline-none [scrollbar-width:thin] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <table className="w-full min-w-[1080px] caption-bottom text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead
                  className={cn(
                    headClassName,
                    "sticky left-0 z-20 w-[280px] pl-5",
                    !isAtStart && "shadow-[6px_0_8px_-6px_rgb(23_23_23/0.15)]",
                  )}
                >
                  Karyawan
                </TableHead>
                <TableHead className={cn(headClassName, "w-[240px]")}>Kontak</TableHead>
                <TableHead className={cn(headClassName, "w-[160px]")}>Posisi</TableHead>
                <TableHead className={cn(headClassName, "w-[160px]")}>Jabatan</TableHead>
                <TableHead className={cn(headClassName, "w-[130px]")}>Bergabung</TableHead>
                <TableHead className={cn(headClassName, "w-[110px]")}>Status</TableHead>
                <TableHead className={cn(headClassName, "w-[130px]")}>Akun user</TableHead>
                {hasActions && (
                  <TableHead
                    className={cn(
                      headClassName,
                      "sticky right-0 z-20 w-[104px] pr-5 text-right",
                      !isAtEnd && "shadow-[-6px_0_8px_-6px_rgb(23_23_23/0.15)]",
                    )}
                  >
                    <span className="sr-only">Aksi</span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((employee) => {
                const joinDate = formatCalendarDate(employee.join_date)

                return (
                  <TableRow
                    key={employee.id}
                    className={cn("group/row hover:bg-stone-50", employee.id === highlightedId && "animate-row-highlight")}
                  >
                    <TableCell
                      className={cn(
                        stickyCellClassName,
                        "left-0 py-3 pl-5",
                        employee.id === highlightedId && "animate-row-highlight",
                        !isAtStart && "shadow-[6px_0_8px_-6px_rgb(23_23_23/0.15)]",
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="size-10 rounded-xl after:rounded-xl">
                          {employee.photo_url && (
                            <AvatarImage src={employee.photo_url} alt="" className="rounded-xl object-cover" />
                          )}
                          <AvatarFallback className="rounded-xl bg-brand-soft text-[13px] font-semibold text-brand-dark">
                            {initialsOf(employee.full_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="max-w-[190px] truncate font-medium text-foreground" title={employee.full_name}>
                            {employee.full_name}
                          </p>
                          <p className="font-mono text-xs text-muted-foreground">{employee.nip}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="py-3">
                      <a
                        href={`mailto:${employee.email}`}
                        className="block max-w-[220px] truncate rounded text-foreground underline-offset-4 outline-none hover:text-brand-dark hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                        title={employee.email}
                      >
                        {employee.email}
                      </a>
                      <p className="text-xs text-muted-foreground tabular-nums">{formatPhone(employee.phone)}</p>
                    </TableCell>
                    <TableCell className="py-3">
                      <ReferenceName record={employee.position} />
                    </TableCell>
                    <TableCell className="py-3">
                      <ReferenceName record={employee.job_title} />
                    </TableCell>
                    <TableCell className="py-3 text-muted-foreground tabular-nums">
                      {joinDate ? <time dateTime={employee.join_date ?? undefined}>{joinDate}</time> : "—"}
                    </TableCell>
                    <TableCell className="py-3">
                      <EmployeeStatusBadge status={employee.status} />
                    </TableCell>
                    <TableCell className="py-3">
                      {employee.has_user_account ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand-dark">
                          <UserCheck className="size-4 text-brand" aria-hidden="true" />
                          Terhubung
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Belum ada</span>
                      )}
                    </TableCell>
                    {hasActions && (
                      <TableCell
                        className={cn(
                          stickyCellClassName,
                          "right-0 py-3 pr-5",
                          employee.id === highlightedId && "animate-row-highlight",
                          !isAtEnd && "shadow-[-6px_0_8px_-6px_rgb(23_23_23/0.15)]",
                        )}
                      >
                        <div className="flex items-center justify-end gap-1">
                          {canUpdate && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  asChild
                                  variant="ghost"
                                  size="icon"
                                  className="size-9 rounded-lg text-stone-500 hover:bg-brand-light hover:text-brand-dark"
                                >
                                  <Link
                                    to={`/employees/${employee.id}/edit`}
                                    state={{ listSearch }}
                                    aria-label={`Edit karyawan ${employee.full_name}`}
                                  >
                                    <Pencil className="size-4" aria-hidden="true" />
                                  </Link>
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Edit</TooltipContent>
                            </Tooltip>
                          )}
                          {canDelete && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  aria-label={`Hapus karyawan ${employee.full_name}`}
                                  onClick={() => onDelete(employee)}
                                  className="size-9 rounded-lg text-stone-500 hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                              </TooltipTrigger>
                              <TooltipContent>Hapus</TooltipContent>
                            </Tooltip>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })}
            </TableBody>
          </table>
        </div>

        {/* Scroll hint: visible while columns are hidden on the right. */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-stone-950/[0.04] to-transparent transition-opacity duration-200",
            isAtEnd ? "opacity-0" : "opacity-100",
            hasActions && "right-[104px]",
          )}
        />
      </div>
      {!isAtEnd && (
        <p className="flex items-center gap-1.5 border-t border-border px-5 py-2 text-xs text-muted-foreground animate-in fade-in-0 duration-200 xl:hidden">
          <MoveHorizontal className="size-3.5" aria-hidden="true" />
          Geser tabel ke samping untuk melihat kolom lainnya.
        </p>
      )}
    </div>
  )
}

function ReferenceName({ record }: { record: Employee["position"] }) {
  if (!record) {
    return <span className="text-muted-foreground">—</span>
  }

  return (
    <span className="flex min-w-0 flex-col">
      <span className="max-w-[150px] truncate text-foreground" title={record.name}>
        {record.name}
      </span>
      {record.status === "inactive" && <span className="text-[11px] text-amber-700">Nonaktif</span>}
    </span>
  )
}

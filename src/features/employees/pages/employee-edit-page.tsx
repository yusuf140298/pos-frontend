import { useCallback } from "react"
import { CircleAlert, RefreshCw, UserX } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { EmployeeStatusBadge } from "@/features/employees/components/employee-status-badge"
import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmployeeForm } from "@/features/employees/components/employee-form"
import { useEmployeeListHref } from "@/features/employees/lib/employee-navigation"
import { useApiResource } from "@/hooks/use-api-resource"
import { employeeService } from "@/services/employee.service"

export default function EmployeeEditPage() {
  const { employeeId } = useParams()
  const navigate = useNavigate()
  const listHref = useEmployeeListHref()
  const id = Number(employeeId)

  const loadEmployee = useCallback((signal: AbortSignal) => employeeService.get(id, signal), [id])
  const { status, data: employee, error, reload } = useApiResource(loadEmployee)

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat data karyawan">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24 rounded" />
          <Skeleton className="h-8 w-64 rounded-lg" />
          <Skeleton className="h-4 w-80 max-w-full rounded" />
        </div>
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <div className="flex items-center gap-5">
            <Skeleton className="size-28 rounded-2xl" />
            <Skeleton className="h-9 w-32 rounded-lg" />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-11 rounded-xl sm:col-span-2" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl sm:col-span-2" />
          </div>
        </div>
      </div>
    )
  }

  if (status === "error" || !employee) {
    const isNotFound = error?.status === 404

    return (
      <div className="rounded-2xl border border-border bg-card">
        {isNotFound ? (
          <EmptyState
            icon={UserX}
            title="Karyawan tidak ditemukan"
            description="Data karyawan ini tidak ada atau sudah dihapus."
            action={
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke daftar karyawan</Link>
              </Button>
            }
            className="py-20"
          />
        ) : (
          <EmptyState
            icon={CircleAlert}
            title="Data karyawan tidak dapat dimuat"
            description={error?.message}
            action={
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            }
            className="py-20"
          />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Edit Karyawan"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{employee.full_name}</span>
            <span className="font-mono text-xs">{employee.nip}</span>
            <EmployeeStatusBadge status={employee.status} />
          </span>
        }
        actions={<BackToListButton href={listHref} />}
      />

      <EmployeeForm
        key={employee.id}
        employee={employee}
        cancelHref={listHref}
        onSaved={(saved) => navigate(listHref, { state: { highlightId: saved.id } })}
      />
    </div>
  )
}

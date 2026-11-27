import { useNavigate } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmployeeForm } from "@/features/employees/components/employee-form"
import { useEmployeeListHref } from "@/features/employees/lib/employee-navigation"

export default function EmployeeCreatePage() {
  const navigate = useNavigate()
  const listHref = useEmployeeListHref()

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Data"
        title="Tambah Karyawan"
        description="Lengkapi data pribadi dan penempatan karyawan baru."
        actions={<BackToListButton href={listHref} />}
      />

      <EmployeeForm
        employee={null}
        cancelHref={listHref}
        onSaved={(employee) => navigate(listHref, { state: { highlightId: employee.id } })}
      />
    </div>
  )
}

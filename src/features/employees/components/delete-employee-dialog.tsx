import { useState } from "react"
import { CircleAlert, Loader2, Trash2, UserCog } from "lucide-react"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { describeEmployeeError } from "@/features/employees/lib/employee-errors"
import { cn } from "@/lib/utils"
import { employeeService } from "@/services/employee.service"
import { isApiError } from "@/types/api"
import type { Employee } from "@/types/employee"

interface DeleteEmployeeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  employee: Employee | null
  onDeleted: (employee: Employee) => void
  /** Called when the employee no longer exists (404), so the list can refresh. */
  onMissing: () => void
}

/**
 * Delete confirmation. Employees that still own a login account cannot be deleted (409), so
 * the dialog explains that up front and points to user management instead.
 * Render it with a new `key` each time it opens so no state carries over between employees.
 */
export function DeleteEmployeeDialog({ open, onOpenChange, employee, onDeleted, onMissing }: DeleteEmployeeDialogProps) {
  const { can } = useAuth()
  const [isDeleting, setIsDeleting] = useState(false)
  const [hasAccountOnServer, setHasAccountOnServer] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!employee) {
    return null
  }

  const hasAccount = Boolean(employee.has_user_account) || hasAccountOnServer

  const handleDelete = async () => {
    setIsDeleting(true)
    setErrorMessage(null)

    try {
      await employeeService.remove(employee.id)
      toast.success("Karyawan berhasil dihapus", { id: "employee-delete", description: employee.full_name })
      onDeleted(employee)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error("Karyawan tidak ditemukan", { id: "employee-delete", description: describeEmployeeError(error, "") })
        onOpenChange(false)
        onMissing()
      } else if (isApiError(error) && error.status === 409) {
        setHasAccountOnServer(true)
      } else {
        setErrorMessage(describeEmployeeError(error, "Karyawan gagal dihapus. Silakan coba lagi."))
      }
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !isDeleting && onOpenChange(nextOpen)}>
      <AlertDialogContent>
        <AlertDialogHeader className="flex-row items-start gap-3.5">
          <span
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset transition-colors",
              hasAccount ? "bg-amber-50 text-amber-600 ring-amber-200" : "bg-red-50 text-red-600 ring-red-200",
            )}
          >
            {hasAccount ? <UserCog className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{hasAccount ? "Karyawan masih memiliki akun user" : "Hapus karyawan?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {hasAccount ? (
                <>
                  <strong className="font-semibold text-foreground">{employee.full_name}</strong> masih terhubung dengan akun
                  login. Hapus akun user-nya terlebih dahulu di Manajemen Akun, lalu hapus data karyawan ini.
                </>
              ) : (
                <>
                  Data karyawan <strong className="font-semibold text-foreground">{employee.full_name}</strong> (NIP{" "}
                  {employee.nip}) akan dihapus dari daftar.
                </>
              )}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        {errorMessage && (
          <p
            role="alert"
            className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {errorMessage}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel asChild>
            <Button variant="outline" disabled={isDeleting} className="h-10 rounded-xl px-4">
              {hasAccount ? "Tutup" : "Batal"}
            </Button>
          </AlertDialogCancel>

          {hasAccount ? (
            can("user.view") && (
              <Button asChild className="h-10 gap-2 rounded-xl px-4 font-semibold shadow-brand">
                <Link to="/users">
                  <UserCog className="size-4" aria-hidden="true" />
                  Buka Manajemen Akun
                </Link>
              </Button>
            )
          ) : (
            <Button
              onClick={() => void handleDelete()}
              disabled={isDeleting}
              className="h-10 gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-600/25"
            >
              {isDeleting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
              {isDeleting ? "Menghapus…" : "Ya, hapus"}
            </Button>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

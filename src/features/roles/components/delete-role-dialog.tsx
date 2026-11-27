import { useState } from "react"
import { CircleAlert, Loader2, Trash2, Users } from "lucide-react"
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
import { describeRoleError } from "@/features/roles/lib/role-errors"
import { cn } from "@/lib/utils"
import { roleService } from "@/services/role.service"
import { isApiError } from "@/types/api"
import type { Role } from "@/types/role"

interface DeleteRoleDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  role: Role | null
  onDeleted: (role: Role) => void
}

/**
 * Delete confirmation. A role that is still assigned to users cannot be deleted (409), so
 * the dialog says so up front. Render it with a new `key` each time it opens.
 */
export function DeleteRoleDialog({ open, onOpenChange, role, onDeleted }: DeleteRoleDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [isInUseOnServer, setIsInUseOnServer] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!role) {
    return null
  }

  const userCount = role.users_count ?? 0
  const isInUse = userCount > 0 || isInUseOnServer

  const handleDelete = async () => {
    setIsDeleting(true)
    setErrorMessage(null)

    try {
      await roleService.remove(role.id)
      toast.success("Role berhasil dihapus", { id: "role-delete", description: role.name })
      onDeleted(role)
    } catch (error) {
      if (isApiError(error) && error.status === 409 && !/protected/i.test(error.message)) {
        setIsInUseOnServer(true)
      } else {
        setErrorMessage(describeRoleError(error, "Role gagal dihapus. Silakan coba lagi."))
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
              "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset",
              isInUse ? "bg-amber-50 text-amber-600 ring-amber-200" : "bg-red-50 text-red-600 ring-red-200",
            )}
          >
            {isInUse ? <Users className="size-5" aria-hidden="true" /> : <Trash2 className="size-5" aria-hidden="true" />}
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>{isInUse ? "Role masih digunakan" : "Hapus role?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {isInUse ? (
                <>
                  Role <strong className="font-semibold text-foreground">{role.name}</strong> masih dipakai
                  {userCount > 0 ? ` oleh ${userCount} user` : " oleh user"}. Pindahkan user tersebut ke role lain di Manajemen Akun,
                  lalu hapus role ini.
                </>
              ) : (
                <>
                  Role <strong className="font-semibold text-foreground">{role.name}</strong> beserta pengaturan hak aksesnya akan
                  dihapus permanen. Tindakan ini tidak dapat dibatalkan.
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
              {isInUse ? "Tutup" : "Batal"}
            </Button>
          </AlertDialogCancel>
          {!isInUse && (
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

import { useState } from "react"
import { CircleAlert, Loader2, Trash2 } from "lucide-react"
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
import { describeUserError } from "@/features/users/lib/user-errors"
import { userService } from "@/services/user.service"
import type { ManagedUser } from "@/types/user"

interface DeleteUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: ManagedUser | null
  onDeleted: (user: ManagedUser) => void
}

/**
 * Delete confirmation for a user account. The employee data stays; only the login is removed
 * and its sessions end. Render it with a new `key` each time it opens.
 */
export function DeleteUserDialog({ open, onOpenChange, user, onDeleted }: DeleteUserDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!user) {
    return null
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    setErrorMessage(null)

    try {
      await userService.remove(user.id)
      toast.success("Akun user berhasil dihapus", { id: "user-delete", description: user.name })
      onDeleted(user)
    } catch (error) {
      setErrorMessage(describeUserError(error, "Akun user gagal dihapus. Silakan coba lagi."))
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={(nextOpen) => !isDeleting && onOpenChange(nextOpen)}>
      <AlertDialogContent>
        <AlertDialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 ring-1 ring-red-200 ring-inset">
            <Trash2 className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1.5">
            <AlertDialogTitle>Hapus akun user?</AlertDialogTitle>
            <AlertDialogDescription>
              Akun <strong className="font-semibold text-foreground">{user.username ? `@${user.username}` : user.email}</strong> milik{" "}
              {user.name} akan dihapus dan semua sesi loginnya diakhiri. Data karyawannya tetap tersimpan, sehingga akun baru dapat
              dibuat kembali nanti.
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
              Batal
            </Button>
          </AlertDialogCancel>
          <Button
            onClick={() => void handleDelete()}
            disabled={isDeleting}
            className="h-10 gap-2 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800 focus-visible:ring-red-600/25"
          >
            {isDeleting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Trash2 className="size-4" aria-hidden="true" />}
            {isDeleting ? "Menghapus…" : "Ya, hapus akun"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

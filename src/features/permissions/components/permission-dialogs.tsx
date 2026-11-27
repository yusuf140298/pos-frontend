import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, KeyRound, Loader2, Save, Trash2 } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { permissionLabel } from "@/lib/permission-labels"
import { permissionService } from "@/services/permission.service"
import { isApiError } from "@/types/api"
import type { Permission } from "@/types/role"

/** StorePermissionRequest::NAME_REGEX */
const NAME_PATTERN = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/

const permissionSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama permission wajib diisi.")
    .max(100, "Nama permission maksimal 100 karakter.")
    .regex(NAME_PATTERN, "Gunakan format modul.aksi dengan huruf kecil, angka, atau garis bawah. Contoh: transaction.refund"),
})

type PermissionFormValues = z.infer<typeof permissionSchema>

function translateNameError(message: string): string {
  if (/already been taken/i.test(message)) {
    return "Permission dengan nama ini sudah ada."
  }

  if (/module\.action/i.test(message)) {
    return "Gunakan format modul.aksi dengan huruf kecil, angka, atau garis bawah. Contoh: transaction.refund"
  }

  return message
}

function describeError(error: unknown, fallback: string): string {
  if (!isApiError(error)) {
    return fallback
  }

  if (error.status === 409) {
    return "Permission sistem dipakai oleh API dan tidak dapat diganti nama atau dihapus."
  }

  if (error.status === 403) {
    return "Anda tidak memiliki izin untuk tindakan ini."
  }

  if (error.status === 404) {
    return "Permission tidak ditemukan. Mungkin sudah dihapus."
  }

  return error.status === null ? error.message : fallback
}

interface PermissionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The permission to rename, or null to create one. */
  permission: Permission | null
  onSaved: (permission: Permission) => void
}

/**
 * Creates a custom permission or renames one. A new permission has no effect until a role
 * receives it and the API checks it, so this is meant for upcoming modules.
 * Render with a new `key` per opening.
 */
export function PermissionFormDialog({ open, onOpenChange, permission, onSaved }: PermissionFormDialogProps) {
  const mode = permission ? "rename" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)
  const form = useForm<PermissionFormValues>({
    resolver: zodResolver(permissionSchema),
    defaultValues: { name: permission?.name ?? "" },
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const name = useWatch({ control: form.control, name: "name" }).trim()
  const preview = NAME_PATTERN.test(name) ? permissionLabel(name) : null

  const handleSubmit = async (values: PermissionFormValues) => {
    setSubmitError(null)

    try {
      const saved = permission ? await permissionService.rename(permission.id, values.name.trim()) : await permissionService.create(values.name.trim())
      toast.success(mode === "create" ? "Permission ditambahkan" : "Nama permission diperbarui", { id: "permission-save", description: saved.name })
      onSaved(saved)
    } catch (error) {
      const nameError = isApiError(error) ? error.errors.name?.[0] : undefined

      if (nameError) {
        form.setError("name", { type: "server", message: translateNameError(nameError) }, { shouldFocus: true })

        return
      }

      setSubmitError(describeError(error, "Permission gagal disimpan. Silakan coba lagi."))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent
        onInteractOutside={(event) => {
          if (isDirty || isSubmitting) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah permission" : "Ganti nama permission"}</DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "Permission baru bisa langsung diberikan ke role. Fiturnya baru berlaku setelah aplikasi memeriksa permission ini."
                : "Role yang memiliki permission ini tetap memilikinya dengan nama baru."}
            </DialogDescription>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form noValidate aria-busy={isSubmitting} onSubmit={(event) => form.handleSubmit(handleSubmit)(event)} className="grid gap-5">
            {submitError && (
              <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submitError}
              </p>
            )}

            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Nama permission <span className="text-red-600" aria-hidden="true">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      onChange={(event) => field.onChange(event.target.value.toLowerCase().replace(/\s+/g, "_"))}
                      autoFocus
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="transaction.refund"
                      maxLength={100}
                      disabled={isSubmitting}
                      className="h-11 rounded-xl font-mono"
                    />
                  </FormControl>
                  <FormDescription>
                    Format <span className="font-mono">modul.aksi</span>, huruf kecil. Spasi otomatis menjadi garis bawah.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div aria-live="polite" className="rounded-xl border border-dashed border-border bg-stone-50 px-4 py-3 text-sm">
              <p className="text-xs font-medium text-muted-foreground">Tampil sebagai</p>
              {preview ? (
                <p className="mt-1 text-foreground">
                  <span className="font-semibold">{preview.module}</span> → {preview.action}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground italic">Isi nama dengan format yang benar untuk melihat pratinjau.</p>
              )}
            </div>

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || (mode === "rename" && !isDirty)} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Tambah permission" : "Simpan nama"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

interface DeletePermissionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  permission: Permission | null
  onDeleted: (permission: Permission) => void
}

/** Delete confirmation; the permission is also removed from every role that has it. */
export function DeletePermissionDialog({ open, onOpenChange, permission, onDeleted }: DeletePermissionDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (!permission) {
    return null
  }

  const roleCount = permission.roles_count ?? 0

  const handleDelete = async () => {
    setIsDeleting(true)
    setErrorMessage(null)

    try {
      await permissionService.remove(permission.id)
      toast.success("Permission dihapus", { id: "permission-delete", description: permission.name })
      onDeleted(permission)
    } catch (error) {
      setErrorMessage(describeError(error, "Permission gagal dihapus. Silakan coba lagi."))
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
            <AlertDialogTitle>Hapus permission?</AlertDialogTitle>
            <AlertDialogDescription>
              Permission <strong className="font-mono font-semibold text-foreground">{permission.name}</strong> akan dihapus permanen
              {roleCount > 0 ? ` dan dicabut dari ${roleCount} role yang memilikinya.` : "."}
            </AlertDialogDescription>
          </div>
        </AlertDialogHeader>

        {errorMessage && (
          <p role="alert" className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200">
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
            {isDeleting ? "Menghapus…" : "Ya, hapus"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Loader2, Save, ShieldPlus } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { describeRoleError, translateRoleNameError } from "@/features/roles/lib/role-errors"
import { roleService } from "@/services/role.service"
import { isApiError } from "@/types/api"
import type { Role } from "@/types/role"

/** StoreRoleRequest / UpdateRoleRequest: required, max 100, unique per guard. */
const roleNameSchema = z.object({
  name: z.string().trim().min(1, "Nama role wajib diisi.").max(100, "Nama role maksimal 100 karakter."),
})

type RoleNameFormValues = z.infer<typeof roleNameSchema>

interface RoleNameDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The role to rename, or null to create a new one. */
  role: Role | null
  onSaved: (role: Role, mode: "create" | "rename") => void
}

/**
 * Creates a role (permissions are chosen afterwards in the side panel) or renames one.
 * Render it with a new `key` each time it opens so the form starts fresh.
 */
export function RoleNameDialog({ open, onOpenChange, role, onSaved }: RoleNameDialogProps) {
  const mode = role ? "rename" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)

  const form = useForm<RoleNameFormValues>({
    resolver: zodResolver(roleNameSchema),
    defaultValues: { name: role?.name ?? "" },
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState

  const handleSubmit = async ({ name }: RoleNameFormValues) => {
    setSubmitError(null)

    try {
      const saved = role ? await roleService.rename(role.id, name.trim()) : await roleService.create(name.trim())

      toast.success(mode === "create" ? "Role berhasil ditambahkan" : "Nama role diperbarui", {
        id: "role-name-save",
        description: mode === "create" ? `${saved.name} · atur hak aksesnya di panel kanan.` : saved.name,
      })
      onSaved(saved, mode)
    } catch (error) {
      const nameError = isApiError(error) ? error.errors.name?.[0] : undefined

      if (nameError) {
        form.setError("name", { type: "server", message: translateRoleNameError(nameError) }, { shouldFocus: true })

        return
      }

      setSubmitError(describeRoleError(error, "Role gagal disimpan. Silakan coba lagi."))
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
            <ShieldPlus className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah role" : "Ubah nama role"}</DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? "Setelah role dibuat, panel hak akses akan terbuka agar Anda bisa langsung memilih izinnya."
                : "Nama baru berlaku untuk semua user yang memakai role ini."}
            </DialogDescription>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form noValidate aria-busy={isSubmitting} onSubmit={(event) => form.handleSubmit(handleSubmit)(event)} className="grid gap-5">
            {submitError && (
              <p
                role="alert"
                className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200"
              >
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
                    Nama role{" "}
                    <span className="text-red-600" aria-hidden="true">
                      *
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoFocus
                      autoComplete="off"
                      placeholder="Contoh: Supervisor Toko"
                      maxLength={100}
                      disabled={isSubmitting}
                      className="h-11 rounded-xl"
                    />
                  </FormControl>
                  <FormDescription>Gunakan nama yang menggambarkan tugas, misalnya Kasir atau Admin Gudang.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || (mode === "rename" && !isDirty)}
                className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none"
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Buat role" : "Simpan nama"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

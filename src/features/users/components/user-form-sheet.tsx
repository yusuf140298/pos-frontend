import { useId, useState, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Crown, Info, Loader2, Lock, Save, TriangleAlert, UserPlus, UserRoundPen } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { PasswordInput } from "@/features/auth/components/password-input"
import { EmployeePicker } from "@/features/users/components/employee-picker"
import type { RoleOptions } from "@/features/users/hooks/use-role-options"
import { SUPER_ADMIN_ROLE } from "@/features/users/lib/user-access"
import { describeUserError, translateUserFieldError } from "@/features/users/lib/user-errors"
import {
  passwordStrength,
  PASSWORD_MIN_LENGTH,
  suggestUsername,
  toCreateUserPayload,
  toUpdateUserPayload,
  toUserFormValues,
  userFieldNames,
  userSchema,
  type UserFormValues,
} from "@/features/users/schemas/user-schema"
import { cn } from "@/lib/utils"
import { userService } from "@/services/user.service"
import { isApiError } from "@/types/api"
import type { Employee } from "@/types/employee"
import type { ManagedUser } from "@/types/user"

interface UserFormSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The account to edit, or null to create one. */
  user: ManagedUser | null
  roleOptions: RoleOptions
  canAssignRoles: boolean
  actorIsSuperAdmin: boolean
  isSelf: boolean
  onSaved: (user: ManagedUser, mode: "create" | "edit") => void
}

const inputClassName = "h-11 rounded-xl"

const strengthLevels = [
  { label: "", className: "bg-stone-200" },
  { label: "Lemah", className: "bg-red-500" },
  { label: "Cukup", className: "bg-amber-500" },
  { label: "Baik", className: "bg-lime-500" },
  { label: "Kuat", className: "bg-emerald-500" },
]

/**
 * Create / edit panel for a user account, sliding in from the right over the list.
 * Render it with a new `key` each time it opens so the form starts from `user`.
 */
export function UserFormSheet({
  open,
  onOpenChange,
  user,
  roleOptions,
  canAssignRoles,
  actorIsSuperAdmin,
  isSelf,
  onSaved,
}: UserFormSheetProps) {
  const mode = user ? "edit" : "create"
  const employeeInputId = useId()
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isDiscardPromptOpen, setIsDiscardPromptOpen] = useState(false)

  const form = useForm<UserFormValues>({
    resolver: zodResolver(userSchema),
    defaultValues: toUserFormValues(user),
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const [changePassword, password, selectedRoles] = useWatch({
    control: form.control,
    name: ["change_password", "password", "roles"],
  })

  /** Roles are only sent when the actor may assign them and the role list could be loaded. */
  const canEditRoles = canAssignRoles && roleOptions.status === "success"

  const requestClose = (nextOpen: boolean) => {
    if (nextOpen || isSubmitting) {
      return
    }

    if (isDirty) {
      setIsDiscardPromptOpen(true)

      return
    }

    onOpenChange(false)
  }

  const selectEmployee = (employee: Employee | null) => {
    setSelectedEmployee(employee)
    form.setValue("employee_id", employee?.id ?? null, { shouldDirty: true, shouldValidate: employee !== null })

    // Prefill the login from the employee, unless the user already typed something.
    if (employee) {
      if (!form.getFieldState("email").isDirty || form.getValues("email") === "") {
        form.setValue("email", employee.email, { shouldDirty: true })
      }

      if (!form.getFieldState("username").isDirty || form.getValues("username") === "") {
        form.setValue("username", suggestUsername(employee.email), { shouldDirty: true })
      }
    }
  }

  const handleSubmit = async (values: UserFormValues) => {
    setSubmitError(null)

    try {
      const saved = user
        ? await userService.update(user.id, toUpdateUserPayload(values, canEditRoles))
        : await userService.create(toCreateUserPayload(values, canEditRoles))

      if (mode === "edit" && isSelf && values.change_password) {
        toast.success("Kata sandi Anda diubah", {
          id: "user-save",
          description: "Semua sesi login diakhiri. Silakan masuk kembali dengan kata sandi baru.",
        })
      } else {
        toast.success(mode === "create" ? "Akun user berhasil dibuat" : "Akun user disimpan", {
          id: "user-save",
          description: `${saved.name} · @${saved.username ?? saved.email}`,
        })
      }

      onSaved(saved, mode)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        let isFirst = true

        for (const field of userFieldNames) {
          const message = error.errors[field]?.[0] ?? (field === "roles" ? error.errors["roles.0"]?.[0] : undefined)

          if (message) {
            form.setError(field, { type: "server", message: translateUserFieldError(field, message) }, { shouldFocus: isFirst })
            isFirst = false
          }
        }
      }

      setSubmitError(describeUserError(error, "Akun user gagal disimpan. Silakan coba lagi."))
    }
  }

  const toggleRole = (role: string, isChecked: boolean) => {
    const next = isChecked ? [...selectedRoles, role] : selectedRoles.filter((name) => name !== role)
    form.setValue("roles", next, { shouldDirty: true })
  }

  const strength = passwordStrength(password)

  return (
    <>
      <Sheet open={open} onOpenChange={requestClose}>
        <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          <SheetHeader className="border-b border-border px-5 pt-5 pb-4 sm:px-6">
            <div className="flex items-start gap-3 pr-8">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
                {mode === "create" ? <UserPlus className="size-5" aria-hidden="true" /> : <UserRoundPen className="size-5" aria-hidden="true" />}
              </span>
              <div className="min-w-0">
                <SheetTitle className="text-lg font-semibold tracking-tight">
                  {mode === "create" ? "Tambah akun user" : `Edit akun ${user?.name ?? ""}`}
                </SheetTitle>
                <SheetDescription className="mt-0.5">
                  {mode === "create"
                    ? "Buat akun login untuk karyawan aktif, lalu tentukan role-nya."
                    : "Ubah data login, role, atau atur ulang kata sandi."}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <Form {...form}>
            <form
              noValidate
              aria-busy={isSubmitting}
              onSubmit={(event) => form.handleSubmit(handleSubmit)(event)}
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="flex-1 space-y-7 overflow-y-auto px-5 py-5 sm:px-6">
                {submitError && (
                  <p
                    role="alert"
                    className="flex gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200"
                  >
                    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    {submitError}
                  </p>
                )}

                <FormSection title="Pemilik akun" description="Setiap akun terhubung dengan satu karyawan.">
                  {mode === "create" ? (
                    <FormField
                      control={form.control}
                      name="employee_id"
                      render={({ fieldState }) => (
                        <FormItem>
                          <FormLabel htmlFor={employeeInputId} className="sr-only">
                            Karyawan
                          </FormLabel>
                          <EmployeePicker
                            inputId={employeeInputId}
                            selected={selectedEmployee}
                            onSelect={selectEmployee}
                            disabled={isSubmitting}
                            error={fieldState.error?.message}
                          />
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  ) : user?.employee ? (
                    <div className="flex items-center gap-3 rounded-xl border border-border bg-stone-50 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">{user.employee.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          <span className="font-mono">{user.employee.nip}</span>
                          {user.employee.position?.name && ` · ${user.employee.position.name}`}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Lock className="size-3.5" aria-hidden="true" />
                        Tidak dapat diganti
                      </span>
                    </div>
                  ) : (
                    <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">Akun ini tidak terhubung dengan data karyawan.</p>
                  )}
                </FormSection>

                <FormSection title="Data login" description="Dipakai untuk masuk ke aplikasi.">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <FormField
                      control={form.control}
                      name="username"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Username <RequiredMark />
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm text-muted-foreground">
                                @
                              </span>
                              <Input
                                {...field}
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                placeholder="budi.santoso"
                                maxLength={50}
                                disabled={isSubmitting}
                                className={cn(inputClassName, "pl-8")}
                              />
                            </div>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>
                            Email login <RequiredMark />
                          </FormLabel>
                          <FormControl>
                            <Input
                              {...field}
                              type="email"
                              autoComplete="off"
                              autoCapitalize="none"
                              spellCheck={false}
                              placeholder="nama@perusahaan.com"
                              maxLength={255}
                              disabled={isSubmitting}
                              className={inputClassName}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </FormSection>

                <FormSection title="Role" description="Menentukan menu dan tindakan yang boleh diakses.">
                  <RolePicker
                    roleOptions={roleOptions}
                    canAssignRoles={canAssignRoles}
                    actorIsSuperAdmin={actorIsSuperAdmin}
                    selected={selectedRoles}
                    onToggle={toggleRole}
                    disabled={isSubmitting}
                  />
                </FormSection>

                <FormSection title="Kata sandi" description={`Minimal ${PASSWORD_MIN_LENGTH} karakter.`}>
                  {mode === "edit" && (
                    <FormField
                      control={form.control}
                      name="change_password"
                      render={({ field }) => (
                        <FormItem className="mb-4 flex flex-row items-center justify-between gap-4 rounded-xl border border-border bg-stone-50/70 px-4 py-3">
                          <div className="space-y-0.5">
                            <FormLabel className="cursor-pointer">Atur ulang kata sandi</FormLabel>
                            <FormDescription>Biarkan nonaktif untuk tetap memakai kata sandi lama.</FormDescription>
                          </div>
                          <FormControl>
                            <Switch
                              checked={field.value}
                              onCheckedChange={(checked) => {
                                field.onChange(checked)

                                if (!checked) {
                                  form.setValue("password", "")
                                  form.setValue("password_confirmation", "")
                                  form.clearErrors(["password", "password_confirmation"])
                                }
                              }}
                              disabled={isSubmitting}
                              className="data-checked:bg-brand"
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  )}

                  {changePassword && (
                    <div className="space-y-4 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <FormField
                          control={form.control}
                          name="password"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                Kata sandi baru <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <PasswordInput {...field} autoComplete="new-password" placeholder="Minimal 8 karakter" disabled={isSubmitting} className={inputClassName} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name="password_confirmation"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                Ulangi kata sandi <RequiredMark />
                              </FormLabel>
                              <FormControl>
                                <PasswordInput {...field} autoComplete="new-password" placeholder="Ketik ulang" disabled={isSubmitting} className={inputClassName} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>

                      <div aria-live="polite" className="space-y-1.5">
                        <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                          {[1, 2, 3, 4].map((level) => (
                            <span
                              key={level}
                              className={cn("h-1.5 rounded-full transition-colors duration-300", strength >= level ? strengthLevels[strength].className : "bg-stone-200")}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {strength > 0 && <span className="font-medium text-foreground">Kekuatan: {strengthLevels[strength].label}. </span>}
                          Gunakan huruf besar, huruf kecil, dan angka. Server produksi mewajibkan ketiganya.
                        </p>
                      </div>

                      {mode === "edit" && (
                        <p className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900">
                          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                          {isSelf
                            ? "Ini akun Anda sendiri. Setelah disimpan, semua sesi login akan diakhiri dan Anda perlu masuk kembali."
                            : "Setelah disimpan, semua sesi login akun ini akan diakhiri."}
                        </p>
                      )}
                    </div>
                  )}
                </FormSection>
              </div>

              <div className="flex flex-col gap-2 border-t border-border bg-card px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
                <Button type="button" variant="outline" onClick={() => requestClose(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                  Batal
                </Button>
                <Button
                  type="submit"
                  disabled={isSubmitting || (mode === "edit" && !isDirty)}
                  className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none"
                >
                  {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                  {isSubmitting ? "Menyimpan…" : mode === "create" ? "Buat akun" : "Simpan perubahan"}
                </Button>
              </div>
            </form>
          </Form>
        </SheetContent>
      </Sheet>

      <AlertDialog open={isDiscardPromptOpen} onOpenChange={setIsDiscardPromptOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Buang perubahan?</AlertDialogTitle>
            <AlertDialogDescription>Isian pada form akun user belum disimpan dan akan hilang.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button variant="outline" autoFocus onClick={() => setIsDiscardPromptOpen(false)} className="h-10 rounded-xl px-4">
              Lanjut mengisi
            </Button>
            <Button
              onClick={() => {
                setIsDiscardPromptOpen(false)
                onOpenChange(false)
              }}
              className="h-10 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700 active:bg-red-800"
            >
              Buang perubahan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function RequiredMark() {
  return (
    <span className="text-red-600" aria-hidden="true">
      *
    </span>
  )
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      {children}
    </section>
  )
}

interface RolePickerProps {
  roleOptions: RoleOptions
  canAssignRoles: boolean
  actorIsSuperAdmin: boolean
  selected: string[]
  onToggle: (role: string, isChecked: boolean) => void
  disabled: boolean
}

/** Checkbox cards for the roles; read-only when the actor may not assign roles. */
function RolePicker({ roleOptions, canAssignRoles, actorIsSuperAdmin, selected, onToggle, disabled }: RolePickerProps) {
  if (!canAssignRoles || roleOptions.status === "forbidden") {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5">
          {selected.length > 0 ? (
            selected.map((role) => (
              <span key={role} className="rounded-md bg-brand-light px-2 py-0.5 text-xs font-medium text-brand-dark ring-1 ring-brand-soft ring-inset">
                {role}
              </span>
            ))
          ) : (
            <span className="text-sm text-muted-foreground italic">Belum ada role.</span>
          )}
        </div>
        <p className="flex gap-2 text-xs text-muted-foreground">
          <Info className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {canAssignRoles
            ? "Daftar role tidak dapat dimuat karena akun Anda tidak memiliki izin melihat role."
            : "Akun Anda tidak memiliki izin mengatur role user."}
        </p>
      </div>
    )
  }

  if (roleOptions.status === "loading") {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Memuat daftar role…
      </p>
    )
  }

  if (roleOptions.status === "error") {
    return (
      <p role="alert" className="flex flex-wrap items-center gap-2 text-sm text-red-700">
        Daftar role gagal dimuat.
        <button type="button" onClick={roleOptions.retry} className="font-medium text-brand-dark underline-offset-4 hover:underline">
          Coba lagi
        </button>
      </p>
    )
  }

  return (
    <fieldset>
      <legend className="sr-only">Pilih role</legend>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {roleOptions.items.map((role) => {
          const isChecked = selected.includes(role.name)
          const isLocked = role.name === SUPER_ADMIN_ROLE && !actorIsSuperAdmin

          return (
            <li key={role.id}>
              <label
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-all has-focus-visible:ring-4 has-focus-visible:ring-ring/20",
                  isChecked ? "border-brand bg-brand-light/50" : "border-border hover:border-stone-300 hover:bg-stone-50",
                  (disabled || isLocked) && "cursor-not-allowed opacity-60",
                )}
              >
                <Checkbox checked={isChecked} onCheckedChange={(checked) => onToggle(role.name, checked === true)} disabled={disabled || isLocked} className="mt-0.5" />
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    {role.is_protected && <Crown className="size-3.5 text-amber-500" aria-hidden="true" />}
                    {role.name}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {role.is_protected
                      ? isLocked
                        ? "Hanya dapat diberikan oleh Super Admin"
                        : "Semua akses"
                      : `${role.permissions?.length ?? 0} izin`}
                  </span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </fieldset>
  )
}

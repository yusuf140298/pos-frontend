import { z } from "zod"

import type { CreateUserPayload, ManagedUser, UpdateUserPayload } from "@/types/user"

/** StoreUserRequest::USERNAME_REGEX */
const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/
/** Password::defaults() outside production; production also requires mixed case and numbers. */
export const PASSWORD_MIN_LENGTH = 8

const baseFields = {
  /** True when creating: the owner employee is then required (it cannot change afterwards). */
  is_new: z.boolean(),
  employee_id: z.number().int().positive().nullable(),
  username: z
    .string()
    .trim()
    .min(3, "Username minimal 3 karakter.")
    .max(50, "Username maksimal 50 karakter.")
    .regex(USERNAME_PATTERN, "Username hanya boleh berisi huruf, angka, titik, tanda hubung, dan garis bawah."),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .max(255, "Email maksimal 255 karakter.")
    .pipe(z.email("Masukkan alamat email yang valid.")),
  /** Only read when changing the password (always when creating). */
  change_password: z.boolean(),
  password: z.string(),
  password_confirmation: z.string(),
  roles: z.array(z.string()),
}

export const userSchema = z.object(baseFields).superRefine((values, context) => {
  if (values.is_new && values.employee_id === null) {
    context.addIssue({ code: "custom", path: ["employee_id"], message: "Pilih karyawan pemilik akun." })
  }

  if (!values.change_password) {
    return
  }

  if (values.password.length < PASSWORD_MIN_LENGTH) {
    context.addIssue({ code: "custom", path: ["password"], message: `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.` })
  }

  if (values.password_confirmation !== values.password) {
    context.addIssue({ code: "custom", path: ["password_confirmation"], message: "Konfirmasi kata sandi tidak sama." })
  }
})

export type UserFormValues = z.infer<typeof userSchema>

export const userFieldNames = ["employee_id", "username", "email", "password", "roles"] as const

export function toUserFormValues(user: ManagedUser | null): UserFormValues {
  return {
    is_new: user === null,
    employee_id: user?.employee?.id ?? null,
    username: user?.username ?? "",
    email: user?.email ?? "",
    change_password: user === null,
    password: "",
    password_confirmation: "",
    roles: user?.roles ?? [],
  }
}

export function toCreateUserPayload(values: UserFormValues, includeRoles: boolean): CreateUserPayload {
  return {
    employee_id: values.employee_id ?? 0,
    username: values.username.trim(),
    email: values.email.trim().toLowerCase(),
    password: values.password,
    password_confirmation: values.password_confirmation,
    ...(includeRoles && { roles: values.roles }),
  }
}

export function toUpdateUserPayload(values: UserFormValues, includeRoles: boolean): UpdateUserPayload {
  return {
    username: values.username.trim(),
    email: values.email.trim().toLowerCase(),
    ...(values.change_password && { password: values.password, password_confirmation: values.password_confirmation }),
    ...(includeRoles && { roles: values.roles }),
  }
}

/** Suggested username from an email address, e.g. "Budi.Santoso@x.id" → "budi.santoso". */
export function suggestUsername(email: string | null | undefined): string {
  const localPart = (email ?? "").split("@")[0] ?? ""

  return localPart
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "")
    .slice(0, 50)
}

/** Rough strength (0–4) for the meter; the server enforces the real rules. */
export function passwordStrength(password: string): number {
  if (password.length === 0) {
    return 0
  }

  const checks = [
    password.length >= PASSWORD_MIN_LENGTH,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    password.length >= 12 || /[^A-Za-z0-9]/.test(password),
  ]

  return checks.filter(Boolean).length
}

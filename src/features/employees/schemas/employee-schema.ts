import { z } from "zod"

import { todayAsCalendarDate } from "@/lib/format"
import type { Employee, EmployeePayload } from "@/types/employee"

/** StoreEmployeeRequest::PHONE_REGEX, applied after removing spaces, dashes, dots and brackets. */
const PHONE_PATTERN = /^(\+62|62|0)8[1-9][0-9]{6,11}$/
/** StoreEmployeeRequest::NIP_REGEX */
const NIP_PATTERN = /^[A-Za-z0-9.\-/]+$/
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export const ADDRESS_MAX_LENGTH = 1000

/** Same formatting characters the backend strips before validating the phone number. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s\-().]/g, "")
}

export const employeeSchema = z.object({
  full_name: z.string().trim().min(1, "Nama lengkap wajib diisi.").max(255, "Nama lengkap maksimal 255 karakter."),
  nip: z
    .string()
    .trim()
    .min(1, "NIP wajib diisi.")
    .max(50, "NIP maksimal 50 karakter.")
    .regex(NIP_PATTERN, "NIP hanya boleh berisi huruf, angka, titik, tanda hubung, dan garis miring."),
  email: z
    .string()
    .trim()
    .min(1, "Email wajib diisi.")
    .max(255, "Email maksimal 255 karakter.")
    .pipe(z.email("Masukkan alamat email yang valid.")),
  phone: z
    .string()
    .trim()
    .min(1, "Nomor HP wajib diisi.")
    .refine((value) => PHONE_PATTERN.test(normalizePhone(value)), "Gunakan nomor seluler Indonesia, contoh 081234567890."),
  address: z.string().trim().max(ADDRESS_MAX_LENGTH, `Alamat maksimal ${ADDRESS_MAX_LENGTH} karakter.`),
  position_id: z.string().regex(/^\d+$/, "Pilih posisi."),
  job_title_id: z.string().regex(/^\d+$/, "Pilih jabatan."),
  join_date: z.string().regex(CALENDAR_DATE_PATTERN, "Tanggal bergabung wajib diisi."),
  status: z.enum(["active", "inactive", "resigned"]),
})

export type EmployeeFormValues = z.infer<typeof employeeSchema>

/** Form fields the server can report validation errors for. */
export const employeeFieldNames = [
  "full_name",
  "nip",
  "email",
  "phone",
  "address",
  "position_id",
  "job_title_id",
  "join_date",
  "status",
] as const satisfies readonly (keyof EmployeeFormValues)[]

export function toEmployeeFormValues(employee: Employee | null): EmployeeFormValues {
  return {
    full_name: employee?.full_name ?? "",
    nip: employee?.nip ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ?? "",
    address: employee?.address ?? "",
    position_id: employee?.position?.id ? String(employee.position.id) : "",
    job_title_id: employee?.job_title?.id ? String(employee.job_title.id) : "",
    join_date: employee?.join_date ?? todayAsCalendarDate(),
    status: employee?.status ?? "active",
  }
}

export function toEmployeePayload(values: EmployeeFormValues): EmployeePayload {
  const address = values.address.trim()

  return {
    full_name: values.full_name.trim(),
    nip: values.nip.trim(),
    email: values.email.trim(),
    phone: normalizePhone(values.phone.trim()),
    address: address === "" ? null : address,
    position_id: Number(values.position_id),
    job_title_id: Number(values.job_title_id),
    join_date: values.join_date,
    status: values.status,
  }
}

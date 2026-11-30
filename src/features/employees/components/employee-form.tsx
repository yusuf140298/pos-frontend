import { useEffect, useRef, useState, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Info, Loader2, PencilLine, RefreshCw, Save, Sparkles, TriangleAlert, UserCheck } from "lucide-react"
import { useForm, useWatch, type ControllerRenderProps } from "react-hook-form"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { EmployeePhotoField } from "@/features/employees/components/employee-photo-field"
import { employeeStatuses } from "@/features/employees/config/employee-status"
import { useAutoEmployeeNip } from "@/features/employees/hooks/use-auto-employee-nip"
import { useReferenceOptions, type ReferenceOptions } from "@/features/employees/hooks/use-reference-options"
import { describeEmployeeError, translateEmployeeFieldError } from "@/features/employees/lib/employee-errors"
import {
  ADDRESS_MAX_LENGTH,
  employeeFieldNames,
  employeeSchema,
  toEmployeeFormValues,
  toEmployeePayload,
  type EmployeeFormValues,
} from "@/features/employees/schemas/employee-schema"
import { useImageDraft } from "@/hooks/use-image-draft"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { cn } from "@/lib/utils"
import { employeeService } from "@/services/employee.service"
import { isApiError } from "@/types/api"
import type { Employee, EmployeePhotoChange } from "@/types/employee"
import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

interface EmployeeFormProps {
  /** The employee to edit, or null to create one. */
  employee: Employee | null
  /** Where "Batal" goes: the list, with its previous filters. */
  cancelHref: string
  /** Called after a successful save; the unsaved-changes guard is already released. */
  onSaved: (employee: Employee) => void
}

const inputClassName = "h-11 rounded-xl"
/**
 * Create / edit form for an employee. Text fields, the photo, position and job title are
 * saved together as one multipart request. Leaving with unsaved changes asks first.
 */
export function EmployeeForm({ employee, cancelHref, onSaved }: EmployeeFormProps) {
  const mode = employee ? "edit" : "create"
  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: toEmployeeFormValues(employee),
    mode: "onTouched",
  })
  const photo = useImageDraft(employee?.photo_url ?? null)
  const { positions, jobTitles } = useReferenceOptions()

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const submitErrorRef = useRef<HTMLParagraphElement>(null)

  const { isSubmitting, isDirty } = form.formState
  const hasChanges = isDirty || photo.hasChanges
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)

  const [fullName, address, status, joinDate] = useWatch({ control: form.control, name: ["full_name", "address", "status", "join_date"] })

  /** New employees get "EMP-<join date>-<number>" automatically; existing NIPs are never rewritten. */
  const [isAutoNip, setIsAutoNip] = useState(mode === "create")
  const autoNip = useAutoEmployeeNip(joinDate, isAutoNip)

  // Mirror the suggestion into the form (empty while it is being generated).
  useEffect(() => {
    if (isAutoNip) {
      form.setValue("nip", autoNip.nip ?? "", { shouldDirty: true, shouldValidate: autoNip.nip !== null })
    }
  }, [isAutoNip, autoNip.nip, form])

  const loseLoginAccess = Boolean(employee?.account) && employee?.status === "active" && status !== "active"

  const handleSubmit = async (values: EmployeeFormValues) => {
    setSubmitError(null)
    setPhotoError(null)

    const photoChange: EmployeePhotoChange =
      photo.draft.kind === "replace"
        ? { kind: "replace", file: photo.draft.file }
        : photo.draft.kind === "remove"
          ? { kind: "remove" }
          : { kind: "unchanged" }

    try {
      const payload = toEmployeePayload(values)
      const saved = employee
        ? await employeeService.update(employee.id, payload, photoChange)
        : await employeeService.create(payload, photoChange)

      toast.success(mode === "create" ? "Karyawan berhasil ditambahkan" : "Data karyawan disimpan", {
        id: "employee-save",
        description: saved.full_name,
      })
      allowNextNavigation()
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 422) {
        let isFirstError = true

        for (const field of employeeFieldNames) {
          const message = error.errors[field]?.[0]

          if (message) {
            form.setError(field, { type: "server", message: translateEmployeeFieldError(field, message) }, { shouldFocus: isFirstError })
            isFirstError = false
          }
        }

        // Someone took the suggested NIP meanwhile: generate the next number and ask to save again.
        if (isAutoNip && /already been taken/i.test(error.errors.nip?.[0] ?? "")) {
          form.setError("nip", { type: "server", message: "NIP ini baru saja dipakai karyawan lain. NIP baru sudah dibuat, silakan simpan lagi." })
          autoNip.regenerate(autoNip.sequence ?? undefined)
        }

        const photoMessage = error.errors.photo?.[0] ?? error.errors.remove_photo?.[0]

        if (photoMessage) {
          setPhotoError(translateEmployeeFieldError("photo", photoMessage))
        }
      }

      const message = describeEmployeeError(error, "Data karyawan gagal disimpan. Silakan coba lagi.")
      setSubmitError(message)
      toast.error("Gagal menyimpan", { id: "employee-save", description: message })
      window.requestAnimationFrame(() => submitErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }))
    }
  }

  return (
    <>
      <Form {...form}>
        <form
          noValidate
          aria-busy={isSubmitting}
          onSubmit={(event) => form.handleSubmit(handleSubmit)(event)}
          className="@container/employee min-w-0 rounded-2xl border border-border bg-card shadow-soft"
        >
          <div className="space-y-8 p-5 sm:p-6">
            {submitError && (
              <p
                ref={submitErrorRef}
                role="alert"
                className="flex scroll-mt-24 gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 animate-in fade-in-0 slide-in-from-top-1 duration-200"
              >
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                {submitError}
              </p>
            )}

            <FormSection title="Foto profil" description="Ditampilkan di daftar karyawan dan profil akun.">
              <EmployeePhotoField
                draft={photo.draft}
                previewUrl={photo.previewUrl}
                hasServerPhoto={Boolean(employee?.photo_url)}
                fullName={fullName}
                onSelectFile={(file) => {
                  setPhotoError(null)
                  photo.selectFile(file)
                }}
                onRemove={photo.markForRemoval}
                onUndo={() => {
                  setPhotoError(null)
                  photo.reset()
                }}
                disabled={isSubmitting}
                error={photoError}
              />
            </FormSection>

            <Separator />

            <FormSection title="Data pribadi" description="Identitas dan kontak karyawan.">
              <div className="grid grid-cols-1 gap-5 @xl/employee:grid-cols-2">
                <FormField
                  control={form.control}
                  name="full_name"
                  render={({ field }) => (
                    <FormItem className="@xl/employee:col-span-2">
                      <FormLabel>
                        Nama lengkap <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" placeholder="Contoh: Budi Santoso" maxLength={255} disabled={isSubmitting} className={inputClassName} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="nip"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <div className="flex items-center justify-between gap-3">
                        <FormLabel>
                          NIP <RequiredMark />
                        </FormLabel>
                        {mode === "create" && (
                          <button
                            type="button"
                            onClick={() => {
                              form.clearErrors("nip")
                              setIsAutoNip((current) => !current)
                            }}
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          >
                            {isAutoNip ? <PencilLine className="size-3.5" aria-hidden="true" /> : <Sparkles className="size-3.5" aria-hidden="true" />}
                            {isAutoNip ? "Isi manual" : "Buat otomatis"}
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <FormControl>
                          <Input
                            {...field}
                            readOnly={isAutoNip}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder={isAutoNip ? "Membuat NIP…" : "Contoh: EMP-2026-02-14-001"}
                            maxLength={50}
                            disabled={isSubmitting}
                            className={cn(inputClassName, "font-mono", isAutoNip && "cursor-default bg-stone-50 pr-10")}
                          />
                        </FormControl>
                        {isAutoNip && autoNip.status === "loading" && (
                          <Loader2 aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                        )}
                        {isAutoNip && autoNip.status === "ready" && (
                          <Sparkles aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-brand animate-in fade-in-0 zoom-in-50 duration-200" />
                        )}
                      </div>
                      <FormDescription aria-live="polite">
                        {!isAutoNip ? (
                          "Huruf, angka, titik, tanda hubung, atau garis miring."
                        ) : autoNip.status === "error" ? (
                          <span className="text-red-700">
                            {autoNip.error ?? "NIP gagal dibuat."}{" "}
                            <button type="button" onClick={() => autoNip.regenerate()} className="font-medium text-brand-dark underline-offset-4 hover:underline">
                              Coba lagi
                            </button>
                          </span>
                        ) : autoNip.status === "ready" ? (
                          <>Otomatis dari tanggal bergabung, karyawan ke-{autoNip.sequence} pada tanggal itu.</>
                        ) : (
                          "Format EMP-tahun-bulan-tanggal-nomor, dari tanggal bergabung."
                        )}
                      </FormDescription>
                      {(!isAutoNip || fieldState.error?.type === "server") && <FormMessage />}
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Nomor HP <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          type="tel"
                          inputMode="tel"
                          autoComplete="off"
                          placeholder="Contoh: 0812-3456-7890"
                          disabled={isSubmitting}
                          className={inputClassName}
                        />
                      </FormControl>
                      <FormDescription>Nomor seluler Indonesia. Spasi dan tanda hubung diabaikan.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem className="@xl/employee:col-span-2">
                      <FormLabel>
                        Email <RequiredMark />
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
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem className="@xl/employee:col-span-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <FormLabel>Alamat</FormLabel>
                        <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                          {address.length}/{ADDRESS_MAX_LENGTH}
                        </span>
                      </div>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={3}
                          placeholder="Jalan, nomor, kota, kode pos (opsional)"
                          maxLength={ADDRESS_MAX_LENGTH}
                          disabled={isSubmitting}
                          className="min-h-24 resize-y rounded-xl"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </FormSection>

            <Separator />

            <FormSection title="Kepegawaian" description="Penempatan, tanggal bergabung, dan status kerja.">
              <div className="grid grid-cols-1 gap-5 @xl/employee:grid-cols-2">
                <FormField
                  control={form.control}
                  name="position_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Posisi <RequiredMark />
                      </FormLabel>
                      <ReferenceSelect
                        field={field}
                        options={positions}
                        current={employee?.position ?? null}
                        placeholder="Pilih posisi"
                        entityLabel="posisi"
                        disabled={isSubmitting}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="job_title_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Jabatan <RequiredMark />
                      </FormLabel>
                      <ReferenceSelect
                        field={field}
                        options={jobTitles}
                        current={employee?.job_title ?? null}
                        placeholder="Pilih jabatan"
                        entityLabel="jabatan"
                        disabled={isSubmitting}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="join_date"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Tanggal bergabung <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input {...field} type="date" disabled={isSubmitting} className={cn(inputClassName, "w-full")} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem className="@xl/employee:col-span-2">
                      <fieldset className="space-y-2">
                        <legend className="text-sm font-medium text-foreground">Status kepegawaian</legend>
                        <div className="grid grid-cols-1 gap-2 @lg/employee:grid-cols-3">
                          {employeeStatuses.map((definition) => {
                            const isSelected = field.value === definition.value

                            return (
                              <label
                                key={definition.value}
                                className={cn(
                                  "relative flex cursor-pointer gap-3 rounded-xl border p-3.5 transition-all has-focus-visible:ring-4 has-focus-visible:ring-ring/20",
                                  isSelected ? "border-brand bg-brand-light/60" : "border-border hover:border-stone-300 hover:bg-stone-50",
                                  isSubmitting && "cursor-not-allowed opacity-60",
                                )}
                              >
                                <input
                                  type="radio"
                                  name={field.name}
                                  value={definition.value}
                                  checked={isSelected}
                                  onChange={() => field.onChange(definition.value)}
                                  onBlur={field.onBlur}
                                  disabled={isSubmitting}
                                  className="mt-0.5 size-4 shrink-0 accent-brand"
                                />
                                <span className="min-w-0">
                                  <span className="block text-sm font-medium text-foreground">{definition.label}</span>
                                  <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{definition.description}</span>
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {employee?.account && (
                  <div className="flex gap-3 rounded-xl border border-border bg-stone-50 px-4 py-3 text-sm @xl/employee:col-span-2">
                    <UserCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">Terhubung dengan akun user</p>
                      <p className="mt-0.5 truncate text-muted-foreground">
                        {employee.account.username ? `@${employee.account.username} · ` : ""}
                        {employee.account.email}
                        {employee.account.roles.length > 0 && ` · ${employee.account.roles.join(", ")}`}
                      </p>
                    </div>
                  </div>
                )}

                {loseLoginAccess && (
                  <p
                    role="status"
                    className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 animate-in fade-in-0 slide-in-from-top-1 duration-200 @xl/employee:col-span-2"
                  >
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    Setelah disimpan, karyawan ini tidak dapat login lagi dan semua sesi login aktifnya akan diakhiri.
                  </p>
                )}
              </div>
            </FormSection>
          </div>

          {/* Sticky footer: always reachable on long forms. */}
          <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/employee:flex-row @xl/employee:items-center @xl/employee:justify-between">
            <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted-foreground">
              {hasChanges ? (
                <>
                  <span aria-hidden="true" className="size-2 rounded-full bg-brand" />
                  Ada perubahan yang belum disimpan
                </>
              ) : (
                <>
                  <Info className="size-4" aria-hidden="true" />
                  {mode === "create" ? "Isi data lalu simpan." : "Belum ada perubahan."}
                </>
              )}
            </p>
            <div className="flex gap-2 @xl/employee:shrink-0">
              <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/employee:flex-none">
                <Link to={cancelHref}>Batal</Link>
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || (mode === "edit" && !hasChanges) || (isAutoNip && autoNip.status === "loading")}
                className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/employee:flex-none"
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan karyawan" : "Simpan perubahan"}
              </Button>
            </div>
          </div>
        </form>
      </Form>

      <UnsavedChangesDialog blocker={blocker} />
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
    <section className="grid grid-cols-1 gap-5 @3xl/employee:grid-cols-[220px_minmax(0,1fr)] @3xl/employee:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

interface ReferenceSelectProps {
  field: ControllerRenderProps<EmployeeFormValues, "position_id" | "job_title_id">
  options: ReferenceOptions
  /** The employee's current assignment; kept selectable even when it is now inactive. */
  current: SimpleMasterDataRecord | null
  placeholder: string
  entityLabel: string
  disabled: boolean
}

/**
 * Position / job title picker. Offers active records only (the backend rejects new inactive
 * assignments), plus the employee's current one so editing other fields never forces a change.
 */
function ReferenceSelect({
  field: { name, value, onChange, onBlur, ref },
  options,
  current,
  placeholder,
  entityLabel,
  disabled,
}: ReferenceSelectProps) {
  const selectable = options.items.filter((record) => record.status === "active" || record.id === current?.id)

  if (current && !selectable.some((record) => record.id === current.id)) {
    selectable.unshift(current)
  }

  const isLoading = options.status === "loading"

  return (
    <>
      <Select
        name={name}
        value={value}
        onValueChange={onChange}
        disabled={disabled || isLoading || selectable.length === 0}
      >
        <FormControl>
          <SelectTrigger ref={ref} onBlur={onBlur} className="h-11 rounded-xl">
            <SelectValue placeholder={isLoading ? "Memuat…" : placeholder} />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {selectable.map((record) => (
            <SelectItem key={record.id} value={String(record.id)}>
              {record.name}
              {record.status === "inactive" && (
                <span className="text-xs font-normal text-amber-700"> · nonaktif</span>
              )}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {options.status === "error" && (
        <p className="flex items-center gap-2 text-xs text-red-700">
          Daftar {entityLabel} gagal dimuat.
          <button
            type="button"
            onClick={options.retry}
            className="inline-flex items-center gap-1 rounded font-medium text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            <RefreshCw className="size-3" aria-hidden="true" />
            Coba lagi
          </button>
        </p>
      )}
      {options.status === "forbidden" && (
        <p className="text-xs text-muted-foreground">
          Akun Anda tidak dapat melihat daftar {entityLabel}. Hubungi administrator untuk mengubahnya.
        </p>
      )}
      {options.status === "success" && options.items.every((record) => record.status !== "active") && !current && (
        <p className="text-xs text-amber-700">Belum ada {entityLabel} aktif. Tambahkan dulu di menu Manajemen {entityLabel === "posisi" ? "Posisi" : "Jabatan"}.</p>
      )}
    </>
  )
}

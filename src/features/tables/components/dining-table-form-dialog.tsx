import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Armchair, CircleAlert, Loader2, Minus, Plus, Save } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { TableAreaOptions } from "@/features/tables/hooks/use-table-area-options"
import {
  describeTableError,
  diningTableLabel,
  MAX_CAPACITY,
  TABLE_DESCRIPTION_MAX_LENGTH,
  TABLE_NAME_MAX_LENGTH,
  TABLE_NUMBER_MAX_LENGTH,
  TABLE_NUMBER_PATTERN,
  translateTableFieldError,
} from "@/features/tables/lib/dining-table"
import { tableService } from "@/services/table.service"
import { isApiError } from "@/types/api"
import type { DiningTable, DiningTablePayload } from "@/types/table"

const squish = (value: string) => value.trim().replace(/\s+/g, " ")

const tableSchema = z.object({
  table_area_id: z.string().min(1, "Pilih area meja."),
  table_number: z
    .string()
    .trim()
    .min(1, "Nomor meja wajib diisi.")
    .max(TABLE_NUMBER_MAX_LENGTH, `Nomor meja maksimal ${TABLE_NUMBER_MAX_LENGTH} karakter.`)
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(TABLE_NUMBER_PATTERN, "Nomor meja hanya boleh huruf, angka, titik, garis miring, tanda hubung, dan garis bawah tanpa spasi.")),
  name: z.string().trim().max(TABLE_NAME_MAX_LENGTH, `Nama maksimal ${TABLE_NAME_MAX_LENGTH} karakter.`),
  capacity: z
    .string()
    .trim()
    .min(1, "Kapasitas wajib diisi.")
    .regex(/^\d+$/, "Kapasitas harus bilangan bulat.")
    .refine((value) => Number(value) >= 1 && Number(value) <= MAX_CAPACITY, `Kapasitas harus antara 1 dan ${MAX_CAPACITY} orang.`),
  description: z.string().trim().max(TABLE_DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${TABLE_DESCRIPTION_MAX_LENGTH} karakter.`),
  is_active: z.boolean(),
})

type TableFormInput = z.input<typeof tableSchema>
type TableFormOutput = z.output<typeof tableSchema>

const serverFields = ["table_area_id", "table_number", "name", "capacity", "description"] as const

function toFormValues(table: DiningTable | null, defaultAreaId: number | null): TableFormInput {
  return {
    table_area_id: table ? String(table.table_area_id) : defaultAreaId ? String(defaultAreaId) : "",
    table_number: table?.table_number ?? "",
    name: table?.name ?? "",
    capacity: table ? String(table.capacity) : "4",
    description: table?.description ?? "",
    is_active: table?.is_active ?? true,
  }
}

interface DiningTableFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The table to edit, or null to create one. */
  table: DiningTable | null
  areas: TableAreaOptions
  /** Preselected area for a new table (the area filter of the list), if any. */
  defaultAreaId: number | null
  onSaved: (table: DiningTable) => void
  /** Called when the table no longer exists (404), so the list can refresh. */
  onMissing: () => void
}

/**
 * Create / edit modal for a dining table. Render it with a new `key` each time it opens. It
 * cannot be dismissed by clicking outside while it has unsaved input or is saving.
 */
export function DiningTableFormDialog({ open, onOpenChange, table, areas, defaultAreaId, onSaved, onMissing }: DiningTableFormDialogProps) {
  const mode = table ? "edit" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)

  const form = useForm<TableFormInput, unknown, TableFormOutput>({
    resolver: zodResolver(tableSchema),
    defaultValues: toFormValues(table, defaultAreaId),
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const descriptionLength = useWatch({ control: form.control, name: "description" }).length

  /** Active areas, plus the table's current area when it has since been deactivated. */
  const selectableAreas = areas.items.filter((area) => area.is_active || area.id === table?.table_area_id)
  const currentAreaMissing = table?.area && !selectableAreas.some((area) => area.id === table.table_area_id)

  const handleSubmit = async (values: TableFormOutput) => {
    setSubmitError(null)

    const payload: DiningTablePayload = {
      table_area_id: Number(values.table_area_id),
      table_number: values.table_number,
      name: values.name === "" ? null : squish(values.name),
      capacity: Number(values.capacity),
      description: values.description === "" ? null : values.description,
      is_active: values.is_active,
    }

    try {
      const saved = table ? await tableService.update(table.id, payload) : await tableService.create(payload)

      toast.success(mode === "create" ? "Meja berhasil ditambahkan" : "Perubahan meja disimpan", {
        id: "dining-table-save",
        description: `${diningTableLabel(saved)}${saved.area ? ` · ${saved.area.name}` : ""}`,
      })
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error("Meja tidak ditemukan", { id: "dining-table-save", description: describeTableError(error, "") })
        onOpenChange(false)
        onMissing()

        return
      }

      if (isApiError(error) && error.status === 422) {
        let hasFieldError = false

        for (const field of serverFields) {
          const message = error.errors[field]?.[0]

          if (message) {
            form.setError(field, { type: "server", message: translateTableFieldError(field, message) }, { shouldFocus: !hasFieldError })
            hasFieldError = true
          }
        }

        if (hasFieldError) {
          return
        }
      }

      setSubmitError(describeTableError(error, "Meja gagal disimpan. Silakan coba lagi."))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent
        className="sm:max-w-xl"
        onInteractOutside={(event) => {
          if (isDirty || isSubmitting) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <Armchair className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah meja" : `Edit meja ${table ? diningTableLabel(table) : ""}`}</DialogTitle>
            <DialogDescription>
              {mode === "create" ? "Nomor meja harus unik di dalam satu area." : "Memindahkan meja ke area lain hanya bisa ke area yang aktif."}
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
              name="table_area_id"
              render={({ field: { ref, onBlur, onChange, value, name } }) => (
                <FormItem>
                  <FormLabel>
                    Area meja <RequiredMark />
                  </FormLabel>
                  <Select name={name} value={value} onValueChange={onChange} disabled={isSubmitting || areas.status === "loading"}>
                    <FormControl>
                      <SelectTrigger ref={ref} onBlur={onBlur} className="h-11 w-full rounded-xl">
                        <SelectValue placeholder={areas.status === "loading" ? "Memuat area…" : "Pilih area meja"} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {selectableAreas.map((area) => (
                        <SelectItem key={area.id} value={String(area.id)}>
                          {area.name}
                          <span className="font-mono text-xs font-normal text-muted-foreground"> · {area.code}</span>
                          {!area.is_active && <span className="text-xs font-normal text-amber-700"> · nonaktif</span>}
                        </SelectItem>
                      ))}
                      {currentAreaMissing && table.area && (
                        <SelectItem value={String(table.area.id)}>
                          {table.area.name}
                          <span className="font-mono text-xs font-normal text-muted-foreground"> · {table.area.code}</span>
                        </SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                  {areas.status === "error" && (
                    <p className="flex items-center gap-2 text-xs text-red-700">
                      Daftar area gagal dimuat.
                      <button type="button" onClick={areas.retry} className="font-semibold underline underline-offset-2">
                        Coba lagi
                      </button>
                    </p>
                  )}
                  {areas.status === "forbidden" && <p className="text-xs text-amber-700">Akun Anda tidak dapat melihat daftar area meja (butuh izin lihat area meja).</p>}
                  {areas.status === "success" && selectableAreas.length === 0 && (
                    <p className="text-xs text-amber-700">Belum ada area meja yang aktif. Tambahkan area di menu Area Meja terlebih dahulu.</p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[160px_minmax(0,1fr)]">
              <FormField
                control={form.control}
                name="table_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nomor meja <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                        autoFocus
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="T01"
                        maxLength={TABLE_NUMBER_MAX_LENGTH}
                        disabled={isSubmitting}
                        className="h-11 rounded-xl font-mono uppercase"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nama meja</FormLabel>
                    <FormControl>
                      <Input {...field} autoComplete="off" placeholder="Contoh: Meja Jendela (opsional)" maxLength={TABLE_NAME_MAX_LENGTH} disabled={isSubmitting} className="h-11 rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="capacity"
              render={({ field }) => {
                const current = Number(field.value) || 0
                const step = (delta: number) => field.onChange(String(Math.min(Math.max(current + delta, 1), MAX_CAPACITY)))

                return (
                  <FormItem>
                    <FormLabel>
                      Kapasitas <RequiredMark />
                    </FormLabel>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Kurangi kapasitas"
                        onClick={() => step(-1)}
                        disabled={isSubmitting || current <= 1}
                        className="size-11 shrink-0 rounded-xl"
                      >
                        <Minus className="size-4" aria-hidden="true" />
                      </Button>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => field.onChange(event.target.value.replace(/\D/g, ""))}
                          inputMode="numeric"
                          autoComplete="off"
                          maxLength={4}
                          disabled={isSubmitting}
                          className="h-11 w-24 rounded-xl text-center font-semibold tabular-nums"
                        />
                      </FormControl>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label="Tambah kapasitas"
                        onClick={() => step(1)}
                        disabled={isSubmitting || current >= MAX_CAPACITY}
                        className="size-11 shrink-0 rounded-xl"
                      >
                        <Plus className="size-4" aria-hidden="true" />
                      </Button>
                      <span className="text-sm text-muted-foreground">orang</span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )
              }}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-baseline justify-between gap-3">
                    <FormLabel>Deskripsi</FormLabel>
                    <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                      {descriptionLength}/{TABLE_DESCRIPTION_MAX_LENGTH}
                    </span>
                  </div>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={2}
                      placeholder="Contoh: dekat jendela, cocok untuk keluarga (opsional)"
                      maxLength={TABLE_DESCRIPTION_MAX_LENGTH}
                      disabled={isSubmitting}
                      className="min-h-20 resize-y rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex flex-row items-center justify-between gap-4 rounded-xl border border-border bg-stone-50/70 px-4 py-3.5">
                  <div className="space-y-0.5">
                    <FormLabel className="cursor-pointer">Status aktif</FormLabel>
                    <FormDescription>
                      {field.value ? "Meja dapat dipakai untuk melayani pelanggan." : "Meja disembunyikan dari pilihan, misalnya sedang diperbaiki atau tidak dipakai."}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                      disabled={isSubmitting}
                      className="data-checked:bg-brand"
                    />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || (mode === "edit" && !isDirty)}
                className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none"
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan meja" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

function RequiredMark() {
  return (
    <span className="text-red-600" aria-hidden="true">
      *
    </span>
  )
}

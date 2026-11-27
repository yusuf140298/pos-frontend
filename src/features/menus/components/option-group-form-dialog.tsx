import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, ListPlus, Loader2, Save } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { RequiredMark } from "@/features/menus/components/menu-list-ui"
import { describeSelectionRule, optionGroupTypes } from "@/features/menus/config/menu-types"
import {
  describeMenuError,
  MAX_SELECTION,
  MENU_CODE_MESSAGE,
  MENU_CODE_PATTERN,
  parseSortOrder,
  squish,
  translateMenuFieldError,
} from "@/features/menus/lib/menu-errors"
import { cn } from "@/lib/utils"
import { menuOptionGroupService } from "@/services/menu.service"
import { isApiError } from "@/types/api"
import type { MenuOptionGroup, MenuOptionGroupPayload, MenuOptionGroupType } from "@/types/menu"

const DESCRIPTION_MAX_LENGTH = 1000
const wholeNumber = /^\d*$/

/** Same selection rules as StoreMenuOptionGroupRequest::after(). */
const schema = z
  .object({
    name: z.string().trim().min(1, "Nama grup wajib diisi.").max(100, "Nama maksimal 100 karakter."),
    code: z
      .string()
      .trim()
      .min(1, "Kode wajib diisi.")
      .max(50, "Kode maksimal 50 karakter.")
      .transform((value) => value.toUpperCase())
      .pipe(z.string().regex(MENU_CODE_PATTERN, MENU_CODE_MESSAGE)),
    type: z.enum(["ADD_ON", "CONDIMENT"]),
    description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
    is_required: z.boolean(),
    min_select: z.string().regex(wholeNumber, "Isi bilangan bulat."),
    max_select: z.string().regex(wholeNumber, "Isi bilangan bulat atau kosongkan."),
    sort_order: z.string().regex(wholeNumber, "Urutan harus bilangan bulat 0 atau lebih."),
    is_active: z.boolean(),
  })
  .superRefine((values, context) => {
    const min = Number(values.min_select || 0)
    const max = values.max_select === "" ? null : Number(values.max_select)

    if (values.is_required && min < 1) {
      context.addIssue({ code: "custom", path: ["min_select"], message: "Grup wajib harus memiliki minimal pilihan 1 atau lebih." })
    }

    if (!values.is_required && min > 0) {
      context.addIssue({ code: "custom", path: ["min_select"], message: "Grup opsional harus 0. Aktifkan \"Wajib dipilih\" bila pelanggan harus memilih." })
    }

    if (min > MAX_SELECTION) {
      context.addIssue({ code: "custom", path: ["min_select"], message: `Maksimal ${MAX_SELECTION}.` })
    }

    if (max !== null && (max < 1 || max > MAX_SELECTION)) {
      context.addIssue({ code: "custom", path: ["max_select"], message: `Isi 1–${MAX_SELECTION}, atau kosongkan untuk tanpa batas.` })
    } else if (max !== null && max < min) {
      context.addIssue({ code: "custom", path: ["max_select"], message: "Tidak boleh lebih kecil dari minimal pilihan." })
    }
  })

type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

const serverFields = ["name", "code", "type", "description", "min_select", "max_select", "sort_order"] as const

interface OptionGroupFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The group to edit, or null to create one. */
  group: MenuOptionGroup | null
  /** Type preselected for a new group (the list's type filter). */
  defaultType?: MenuOptionGroupType
  onSaved: (group: MenuOptionGroup) => void
  onMissing: () => void
}

/** Create / edit modal for an add-on or condiment group and its selection rules. */
export function OptionGroupFormDialog({ open, onOpenChange, group, defaultType = "ADD_ON", onSaved, onMissing }: OptionGroupFormDialogProps) {
  const mode = group ? "edit" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: group?.name ?? "",
      code: group?.code ?? "",
      type: group?.type ?? defaultType,
      description: group?.description ?? "",
      is_required: group?.is_required ?? false,
      min_select: String(group?.min_select ?? 0),
      max_select: group ? (group.max_select === null ? "" : String(group.max_select)) : "1",
      sort_order: String(group?.sort_order ?? 0),
      is_active: group?.is_active ?? true,
    },
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const [description, isRequired, minSelect, maxSelect] = useWatch({ control: form.control, name: ["description", "is_required", "min_select", "max_select"] })
  const rulePreview = describeSelectionRule({ is_required: isRequired, min_select: Number(minSelect || 0), max_select: maxSelect === "" ? null : Number(maxSelect) })

  const handleSubmit = async (values: FormOutput) => {
    setSubmitError(null)

    const payload: MenuOptionGroupPayload = {
      name: squish(values.name),
      code: values.code,
      type: values.type,
      description: values.description === "" ? null : values.description,
      is_required: values.is_required,
      min_select: Number(values.min_select || 0),
      max_select: values.max_select === "" ? null : Number(values.max_select),
      sort_order: parseSortOrder(values.sort_order),
      is_active: values.is_active,
    }

    try {
      const saved = group ? await menuOptionGroupService.update(group.id, payload) : await menuOptionGroupService.create(payload)
      toast.success(mode === "create" ? "Grup berhasil ditambahkan" : "Perubahan grup disimpan", { id: "option-group-save", description: saved.name })
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error("Grup tidak ditemukan", { id: "option-group-save", description: describeMenuError(error, "grup", "") })
        onOpenChange(false)
        onMissing()

        return
      }

      if (isApiError(error) && error.status === 422) {
        let isFirst = true

        for (const field of serverFields) {
          const message = error.errors[field]?.[0]

          if (message) {
            form.setError(field, { type: "server", message: translateMenuFieldError(field, message) }, { shouldFocus: isFirst })
            isFirst = false
          }
        }

        if (!isFirst) {
          return
        }
      }

      setSubmitError(describeMenuError(error, "grup", "Grup gagal disimpan. Silakan coba lagi."))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => {
          if (isDirty || isSubmitting) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <ListPlus className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah grup" : "Edit grup"}</DialogTitle>
            <DialogDescription>Satu grup berisi beberapa pilihan, misalnya grup &quot;Topping&quot; berisi telur, keju, dan sosis.</DialogDescription>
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
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Jenis <RequiredMark />
                  </FormLabel>
                  <div role="radiogroup" aria-label="Jenis grup" className="grid gap-3 sm:grid-cols-2">
                    {optionGroupTypes.map((type) => {
                      const Icon = type.icon
                      const isSelected = field.value === type.value

                      return (
                        <button
                          key={type.value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={isSubmitting}
                          onClick={() => field.onChange(type.value)}
                          className={cn(
                            "flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            isSelected ? "border-brand bg-brand-light/50" : "border-border hover:bg-stone-50",
                          )}
                        >
                          <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset", type.badgeClassName)}>
                            <Icon className="size-4.5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold text-foreground">{type.label}</span>
                            <span className="block text-xs leading-relaxed text-muted-foreground">{type.description}</span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_170px]">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nama grup <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input {...field} autoFocus autoComplete="off" placeholder="Contoh: Topping, Level Pedas, Saus" maxLength={100} disabled={isSubmitting} className="h-11 rounded-xl" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Kode <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                        autoComplete="off"
                        autoCapitalize="characters"
                        spellCheck={false}
                        placeholder="TOPPING"
                        maxLength={50}
                        disabled={isSubmitting}
                        className="h-11 rounded-xl font-mono uppercase"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <fieldset className="space-y-4 rounded-xl border border-border p-4">
              <legend className="px-1 text-sm font-semibold text-foreground">Aturan pemilihan</legend>
              <FormField
                control={form.control}
                name="is_required"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <FormLabel className="cursor-pointer">Wajib dipilih</FormLabel>
                      <FormDescription>{field.value ? "Pelanggan harus memilih sebelum pesanan disimpan." : "Pelanggan boleh tidak memilih apa pun."}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={(checked) => {
                          field.onChange(checked)
                          // Keep min_select consistent with the switch (required ⇒ ≥ 1, optional ⇒ 0).
                          const currentMin = Number(form.getValues("min_select") || 0)
                          form.setValue("min_select", checked ? String(Math.max(currentMin, 1)) : "0", { shouldDirty: true, shouldValidate: true })
                        }}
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
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="min_select"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Minimal pilihan</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => field.onChange(event.target.value.replace(/\D/g, ""))}
                          inputMode="numeric"
                          maxLength={3}
                          disabled={isSubmitting || !isRequired}
                          className="h-11 rounded-xl tabular-nums"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="max_select"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Maksimal pilihan</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => field.onChange(event.target.value.replace(/\D/g, ""))}
                          inputMode="numeric"
                          maxLength={3}
                          placeholder="Tanpa batas"
                          disabled={isSubmitting}
                          className="h-11 rounded-xl tabular-nums"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-muted-foreground">
                Ringkasan: <span className="font-semibold text-foreground">{rulePreview}</span>. Isi maksimal 1 untuk pilihan tunggal (misalnya level pedas).
              </p>
            </fieldset>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-baseline justify-between gap-3">
                    <FormLabel>Deskripsi</FormLabel>
                    <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                      {description.length}/{DESCRIPTION_MAX_LENGTH}
                    </span>
                  </div>
                  <FormControl>
                    <Textarea {...field} rows={2} placeholder="Keterangan untuk kasir (opsional)" maxLength={DESCRIPTION_MAX_LENGTH} disabled={isSubmitting} className="min-h-20 resize-y rounded-xl" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[170px_minmax(0,1fr)]">
              <FormField
                control={form.control}
                name="sort_order"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Urutan tampil</FormLabel>
                    <FormControl>
                      <Input {...field} onChange={(event) => field.onChange(event.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={7} disabled={isSubmitting} className="h-11 rounded-xl tabular-nums" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between gap-4 self-start rounded-xl border border-border bg-stone-50/70 px-4 py-3.5 sm:mt-6">
                    <div className="space-y-0.5">
                      <FormLabel className="cursor-pointer">Status aktif</FormLabel>
                      <FormDescription>{field.value ? "Dapat dipasang ke menu." : "Tidak bisa dipasang ke menu baru."}</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} disabled={isSubmitting} className="data-checked:bg-brand" />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || (mode === "edit" && !isDirty)} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan grup" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

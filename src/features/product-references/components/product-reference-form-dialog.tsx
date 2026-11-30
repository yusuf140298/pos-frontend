import { useMemo, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Loader2, Save } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  capitalize,
  type ProductReferenceConfig,
  type ProductReferenceFormValues,
  type ProductReferencePayload,
  type ProductReferenceRecord,
  usageOf,
} from "@/features/product-references/config"
import { describeReferenceError, translateReferenceFieldError } from "@/features/product-references/lib/product-reference-errors"
import {
  createProductReferenceSchema,
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  squish,
  toProductReferenceFormValues,
} from "@/features/product-references/schemas/product-reference-schema"
import { cn } from "@/lib/utils"
import { isApiError } from "@/types/api"

interface ProductReferenceFormDialogProps<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload> {
  config: ProductReferenceConfig<TRecord, TPayload>
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The record to edit, or null to create one. */
  record: TRecord | null
  onSaved: (record: TRecord) => void
  /** Called when the record no longer exists (404), so the list can refresh. */
  onMissing: () => void
}

/**
 * Create / edit modal for a reference record (category, unit, table area). Render it with a new `key` each time it opens.
 * It cannot be dismissed by clicking outside while it has unsaved input or is saving.
 */
export function ProductReferenceFormDialog<TRecord extends ProductReferenceRecord, TPayload extends ProductReferencePayload>({
  config,
  open,
  onOpenChange,
  record,
  onSaved,
  onMissing,
}: ProductReferenceFormDialogProps<TRecord, TPayload>) {
  const { label, icon: Icon, codeField, service } = config
  const usageNoun = usageOf(config).noun
  const mode = record ? "edit" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)

  const schema = useMemo(() => createProductReferenceSchema(codeField), [codeField])
  const form = useForm<ProductReferenceFormValues>({
    resolver: zodResolver(schema),
    defaultValues: toProductReferenceFormValues(record, codeField.getValue, config.typeField),
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const descriptionLength = useWatch({ control: form.control, name: "description" }).length

  const handleSubmit = async (values: ProductReferenceFormValues) => {
    setSubmitError(null)

    const normalized: ProductReferenceFormValues = {
      ...values,
      name: squish(values.name),
      code: codeField.uppercase ? squish(values.code).toUpperCase() : squish(values.code),
      description: values.description.trim(),
    }

    try {
      const payload = config.toPayload(normalized)
      const saved = record ? await service.update(record.id, payload) : await service.create(payload)

      toast.success(mode === "create" ? `${capitalize(label)} berhasil ditambahkan` : `Perubahan ${label} disimpan`, {
        id: "product-reference-save",
        description: saved.name,
      })
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error(`${capitalize(label)} tidak ditemukan`, { id: "product-reference-save", description: describeReferenceError(error, label, "", usageNoun) })
        onOpenChange(false)
        onMissing()

        return
      }

      if (isApiError(error) && error.status === 422) {
        const nameError = error.errors.name?.[0]
        const codeError = error.errors[codeField.errorKey]?.[0]
        const descriptionError = error.errors.description?.[0]
        const typeError = config.typeField ? error.errors[config.typeField.key]?.[0] : undefined

        if (typeError) {
          form.setError("type", { type: "server", message: typeError })
        }

        if (nameError) {
          form.setError("name", { type: "server", message: translateReferenceFieldError("Nama", nameError) }, { shouldFocus: true })
        }

        if (codeError) {
          form.setError("code", { type: "server", message: translateReferenceFieldError(codeField.label, codeError) }, { shouldFocus: !nameError })
        }

        if (descriptionError) {
          form.setError("description", { type: "server", message: descriptionError })
        }

        if (nameError || codeError || descriptionError || typeError) {
          return
        }
      }

      setSubmitError(describeReferenceError(error, label, `${capitalize(label)} gagal disimpan. Silakan coba lagi.`, usageNoun))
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
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? `Tambah ${label}` : `Edit ${label}`}</DialogTitle>
            <DialogDescription>
              {mode === "create"
                ? `${capitalize(label)} baru dapat langsung dipilih saat menambah ${usageNoun}.`
                : `Perubahan berlaku untuk semua ${usageNoun} dengan ${label} ini.`}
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

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_180px]">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nama {label} <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        autoFocus
                        autoComplete="off"
                        placeholder={config.namePlaceholder}
                        maxLength={NAME_MAX_LENGTH}
                        disabled={isSubmitting}
                        className="h-11 rounded-xl"
                      />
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
                      {codeField.label} <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(event) => field.onChange(codeField.uppercase ? event.target.value.toUpperCase() : event.target.value)}
                        autoComplete="off"
                        autoCapitalize={codeField.uppercase ? "characters" : "none"}
                        spellCheck={false}
                        placeholder={codeField.placeholder}
                        maxLength={codeField.maxLength}
                        disabled={isSubmitting}
                        className={cn("h-11 rounded-xl font-mono", codeField.uppercase && "uppercase")}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <p className="-mt-3 text-xs text-muted-foreground">{codeField.hint}</p>

            {config.typeField && (
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{config.typeField?.label}</FormLabel>
                    <div role="radiogroup" aria-label={config.typeField?.label} className="grid gap-2 sm:grid-cols-3">
                      {config.typeField?.options.map((option) => {
                        const isSelected = field.value === option.value

                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={isSubmitting}
                            onClick={() => field.onChange(option.value)}
                            className={cn(
                              "rounded-xl border px-3 py-2.5 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                              isSelected ? "border-brand bg-brand-light/50 ring-1 ring-brand" : "border-border hover:bg-stone-50",
                            )}
                          >
                            <span className="block text-sm font-semibold text-foreground">{option.label}</span>
                            <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{option.description}</span>
                          </button>
                        )
                      })}
                    </div>
                    <FormDescription>{config.typeField?.hint}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-baseline justify-between gap-3">
                    <FormLabel>Deskripsi</FormLabel>
                    <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                      {descriptionLength}/{DESCRIPTION_MAX_LENGTH}
                    </span>
                  </div>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      placeholder={config.descriptionPlaceholder}
                      maxLength={DESCRIPTION_MAX_LENGTH}
                      disabled={isSubmitting}
                      className="min-h-24 resize-y rounded-xl"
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
                      {field.value
                        ? `${capitalize(label)} dapat dipilih saat menambah atau mengubah ${usageNoun}.`
                        : `${capitalize(label)} disembunyikan dari pilihan, tetapi ${usageNoun} yang sudah memakainya tidak berubah.`}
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
                {isSubmitting ? "Menyimpan…" : mode === "create" ? `Simpan ${label}` : "Simpan perubahan"}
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

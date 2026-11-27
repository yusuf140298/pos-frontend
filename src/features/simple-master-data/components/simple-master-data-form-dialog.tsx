import { useState } from "react"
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
import { capitalize, type SimpleMasterDataConfig } from "@/features/simple-master-data/config"
import { describeRequestError, translateNameError } from "@/features/simple-master-data/lib/simple-master-data-errors"
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  simpleMasterDataSchema,
  toFormValues,
  toPayload,
  type SimpleMasterDataFormValues,
} from "@/features/simple-master-data/schemas/simple-master-data-schema"
import { isApiError } from "@/types/api"
import type { SimpleMasterDataRecord } from "@/types/simple-master-data"

interface SimpleMasterDataFormDialogProps {
  config: SimpleMasterDataConfig
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The record to edit, or null to create a new one. */
  record: SimpleMasterDataRecord | null
  /** Called with the saved record after a successful create or update. */
  onSaved: (record: SimpleMasterDataRecord, mode: "create" | "edit") => void
  /** Called when the record no longer exists (404), so the list can refresh. */
  onMissing: () => void
}

/**
 * Create / edit modal. Render it with a new `key` each time it opens so the form starts from
 * `record`; it keeps its values while closing so the exit animation never shows an empty form.
 * It cannot be dismissed by clicking outside while it has unsaved input or is saving.
 */
export function SimpleMasterDataFormDialog({
  config,
  open,
  onOpenChange,
  record,
  onSaved,
  onMissing,
}: SimpleMasterDataFormDialogProps) {
  const { label, icon: Icon, service, form: copy } = config
  const mode = record ? "edit" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)

  const form = useForm<SimpleMasterDataFormValues>({
    resolver: zodResolver(simpleMasterDataSchema),
    defaultValues: toFormValues(record),
    mode: "onTouched",
  })

  const { isSubmitting, isDirty } = form.formState
  const descriptionLength = useWatch({ control: form.control, name: "description" }).length

  const requestClose = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) {
      return
    }

    onOpenChange(nextOpen)
  }

  const handleSubmit = async (values: SimpleMasterDataFormValues) => {
    setSubmitError(null)
    const payload = toPayload(values)

    try {
      const saved = record ? await service.update(record.id, payload) : await service.create(payload)

      toast.success(mode === "create" ? `${capitalize(label)} berhasil ditambahkan` : `Perubahan ${label} disimpan`, {
        id: "master-data-save",
        description: saved.name,
      })
      onSaved(saved, mode)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error(`${capitalize(label)} tidak ditemukan`, {
          id: "master-data-save",
          description: describeRequestError(error, label, ""),
        })
        onOpenChange(false)
        onMissing()

        return
      }

      if (isApiError(error) && error.status === 422) {
        const nameError = error.errors.name?.[0]
        const descriptionError = error.errors.description?.[0]

        if (nameError) {
          form.setError("name", { type: "server", message: translateNameError(nameError, label) }, { shouldFocus: true })
        }

        if (descriptionError) {
          form.setError("description", { type: "server", message: descriptionError })
        }

        if (nameError || descriptionError) {
          return
        }
      }

      setSubmitError(describeRequestError(error, label, `${capitalize(label)} gagal disimpan. Silakan coba lagi.`))
    }
  }

  return (
    <Dialog open={open} onOpenChange={requestClose}>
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
              {mode === "create" ? copy.createDescription : copy.editDescription}
            </DialogDescription>
          </div>
        </DialogHeader>

        <Form {...form}>
          <form
            noValidate
            aria-busy={isSubmitting}
            onSubmit={(event) => form.handleSubmit(handleSubmit)(event)}
            className="grid gap-5"
          >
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
                    Nama {label} <span className="text-red-600" aria-hidden="true">*</span>
                  </FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      autoFocus
                      autoComplete="off"
                      placeholder={copy.namePlaceholder}
                      maxLength={NAME_MAX_LENGTH}
                      disabled={isSubmitting}
                      aria-required="true"
                      className="h-11 rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
                      placeholder={copy.descriptionPlaceholder}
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
                        ? `${capitalize(label)} dapat dipilih saat mengelola data karyawan.`
                        : `${capitalize(label)} disembunyikan dari pilihan, tetapi data karyawan tetap tersimpan.`}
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
              <Button
                type="button"
                variant="outline"
                onClick={() => requestClose(false)}
                disabled={isSubmitting}
                className="h-10 rounded-xl px-4"
              >
                Batal
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || (mode === "edit" && !isDirty)}
                className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none"
              >
                {isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="size-4" aria-hidden="true" />
                )}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? `Simpan ${label}` : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

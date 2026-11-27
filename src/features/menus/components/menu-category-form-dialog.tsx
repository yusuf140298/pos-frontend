import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, LayoutList, Loader2, Save } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { toast } from "sonner"
import { z } from "zod"

import { ImagePickerField } from "@/components/shared/image-picker-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { RequiredMark } from "@/features/menus/components/menu-list-ui"
import { describeMenuError, MENU_CODE_MESSAGE, MENU_CODE_PATTERN, parseSortOrder, squish, translateMenuFieldError } from "@/features/menus/lib/menu-errors"
import { saveWithImage } from "@/features/menus/lib/save-with-image"
import { useImageDraft } from "@/hooks/use-image-draft"
import { menuCategoryService } from "@/services/menu.service"
import { isApiError } from "@/types/api"
import type { MenuCategory, MenuCategoryPayload } from "@/types/menu"

const DESCRIPTION_MAX_LENGTH = 1000

const schema = z.object({
  name: z.string().trim().min(1, "Nama kategori wajib diisi.").max(100, "Nama maksimal 100 karakter."),
  code: z
    .string()
    .trim()
    .min(1, "Kode wajib diisi.")
    .max(50, "Kode maksimal 50 karakter.")
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(MENU_CODE_PATTERN, MENU_CODE_MESSAGE)),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  sort_order: z.string().regex(/^\d*$/, "Urutan harus bilangan bulat 0 atau lebih."),
  is_active: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

const serverFields = ["name", "code", "description", "sort_order"] as const

interface MenuCategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The category to edit, or null to create one. */
  category: MenuCategory | null
  onSaved: (category: MenuCategory) => void
  onMissing: () => void
}

/**
 * Create / edit modal for a menu category, with an optional image. Render it with a new `key`
 * each time it opens. Not dismissed by clicking outside while it has unsaved input.
 */
export function MenuCategoryFormDialog({ open, onOpenChange, category, onSaved, onMissing }: MenuCategoryFormDialogProps) {
  const mode = category ? "edit" : "create"
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      code: category?.code ?? "",
      description: category?.description ?? "",
      sort_order: String(category?.sort_order ?? 0),
      is_active: category?.is_active ?? true,
    },
    mode: "onTouched",
  })
  const image = useImageDraft(category?.image_url ?? null)
  const [savedCategory, setSavedCategory] = useState<MenuCategory | null>(category)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)

  const { isSubmitting, isDirty } = form.formState
  const hasChanges = isDirty || image.hasChanges
  const descriptionLength = useWatch({ control: form.control, name: "description" }).length

  const handleSubmit = async (values: FormOutput) => {
    setSubmitError(null)
    setImageError(null)

    const payload: MenuCategoryPayload = {
      name: squish(values.name),
      code: values.code,
      description: values.description === "" ? null : values.description,
      sort_order: parseSortOrder(values.sort_order),
      is_active: values.is_active,
    }

    const result = await saveWithImage({ service: menuCategoryService, record: savedCategory, payload, hasFieldChanges: isDirty, image: image.draft })

    if (result.ok) {
      toast.success(mode === "create" ? "Kategori menu berhasil ditambahkan" : "Perubahan kategori menu disimpan", { id: "menu-category-save", description: result.record.name })
      onSaved(result.record)

      return
    }

    if (result.record) {
      setSavedCategory(result.record)
    }

    const { error } = result

    if (isApiError(error) && error.status === 404) {
      toast.error("Kategori menu tidak ditemukan", { id: "menu-category-save", description: describeMenuError(error, "kategori menu", "") })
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

      if (error.errors.image?.[0]) {
        setImageError(translateMenuFieldError("image", error.errors.image[0]))
      }
    }

    const savedNote = result.completedSteps.includes("update") ? " Data kategori lainnya sudah tersimpan." : ""
    setSubmitError(`${describeMenuError(error, "kategori menu", "Kategori menu gagal disimpan. Silakan coba lagi.")}${savedNote}`)
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => {
          if (hasChanges || isSubmitting) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <LayoutList className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah kategori menu" : "Edit kategori menu"}</DialogTitle>
            <DialogDescription>Kategori mengelompokkan menu di layar kasir, misalnya Makanan Utama, Minuman Dingin, atau Camilan.</DialogDescription>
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

            <ImagePickerField
              draft={image.draft}
              previewUrl={image.previewUrl}
              hasServerImage={Boolean(savedCategory?.image_url)}
              labels={{ noun: "gambar", owner: "kategori" }}
              placeholder={<LayoutList className="size-9 text-stone-300" aria-hidden="true" />}
              onSelectFile={(file) => {
                setImageError(null)
                image.selectFile(file)
              }}
              onRemove={image.markForRemoval}
              onUndo={() => {
                setImageError(null)
                image.reset()
              }}
              disabled={isSubmitting}
              error={imageError}
            />

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_170px]">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nama kategori <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input {...field} autoFocus autoComplete="off" placeholder="Contoh: Makanan Utama" maxLength={100} disabled={isSubmitting} className="h-11 rounded-xl" />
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
                        placeholder="MKN"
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
                    <Textarea {...field} rows={2} placeholder="Keterangan singkat (opsional)" maxLength={DESCRIPTION_MAX_LENGTH} disabled={isSubmitting} className="min-h-20 resize-y rounded-xl" />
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
                    <FormDescription>Angka kecil tampil lebih dulu.</FormDescription>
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
                      <FormDescription>{field.value ? "Dapat dipilih untuk menu baru." : "Disembunyikan; menu di dalamnya tidak berubah."}</FormDescription>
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
              <Button type="submit" disabled={isSubmitting || (mode === "edit" && !hasChanges)} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan kategori" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

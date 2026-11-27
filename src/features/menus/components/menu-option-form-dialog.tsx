import { useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, CirclePlus, Loader2, Save } from "lucide-react"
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
import {
  describeMenuError,
  MAX_MENU_PRICE,
  MENU_CODE_MESSAGE,
  MENU_CODE_PATTERN,
  parseSortOrder,
  squish,
  translateMenuFieldError,
} from "@/features/menus/lib/menu-errors"
import { decimalToRupiahInput, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { menuOptionService } from "@/services/menu.service"
import { isApiError } from "@/types/api"
import type { MenuOption, MenuOptionGroup, MenuOptionPayload } from "@/types/menu"

const DESCRIPTION_MAX_LENGTH = 1000

const schema = z.object({
  name: z.string().trim().min(1, "Nama pilihan wajib diisi.").max(100, "Nama maksimal 100 karakter."),
  code: z
    .string()
    .trim()
    .min(1, "Kode wajib diisi.")
    .max(50, "Kode maksimal 50 karakter.")
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(MENU_CODE_PATTERN, MENU_CODE_MESSAGE)),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  additional_price: z.string().refine((value) => {
    const amount = Number(rupiahInputToDecimal(value || "0"))

    return Number.isFinite(amount) && amount >= 0 && amount <= MAX_MENU_PRICE
  }, "Harga tambahan tidak valid."),
  sort_order: z.string().regex(/^\d*$/, "Urutan harus bilangan bulat 0 atau lebih."),
  is_active: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

const serverFields = ["name", "code", "description", "additional_price", "sort_order"] as const

interface MenuOptionFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  group: MenuOptionGroup
  /** The option to edit, or null to create one. */
  option: MenuOption | null
  /** Suggested display position for a new option (after the last one). */
  nextSortOrder: number
  onSaved: (option: MenuOption) => void
  onMissing: () => void
}

/** Create / edit modal for one choice inside an add-on or condiment group. */
export function MenuOptionFormDialog({ open, onOpenChange, group, option, nextSortOrder, onSaved, onMissing }: MenuOptionFormDialogProps) {
  const mode = option ? "edit" : "create"
  const [submitError, setSubmitError] = useState<string | null>(null)
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: option?.name ?? "",
      code: option?.code ?? "",
      description: option?.description ?? "",
      additional_price: option ? decimalToRupiahInput(option.additional_price) : "0",
      sort_order: String(option?.sort_order ?? nextSortOrder),
      is_active: option?.is_active ?? true,
    },
    mode: "onTouched",
  })
  const { isSubmitting, isDirty } = form.formState
  const [description, price] = useWatch({ control: form.control, name: ["description", "additional_price"] })
  const isFree = Number(rupiahInputToDecimal(price || "0")) === 0

  const handleSubmit = async (values: FormOutput) => {
    setSubmitError(null)

    const payload: MenuOptionPayload = {
      name: squish(values.name),
      code: values.code,
      description: values.description === "" ? null : values.description,
      additional_price: rupiahInputToDecimal(values.additional_price || "0") || "0",
      sort_order: parseSortOrder(values.sort_order),
      is_active: values.is_active,
    }

    try {
      const saved = option ? await menuOptionService.update(group.id, option.id, payload) : await menuOptionService.create(group.id, payload)
      toast.success(mode === "create" ? "Pilihan berhasil ditambahkan" : "Perubahan pilihan disimpan", { id: "menu-option-save", description: saved.name })
      onSaved(saved)
    } catch (error) {
      if (isApiError(error) && error.status === 404) {
        toast.error("Pilihan tidak ditemukan", { id: "menu-option-save", description: describeMenuError(error, "pilihan", "") })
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

      setSubmitError(describeMenuError(error, "pilihan", "Pilihan gagal disimpan. Silakan coba lagi."))
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !isSubmitting && onOpenChange(nextOpen)}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        onInteractOutside={(event) => {
          if (isDirty || isSubmitting) {
            event.preventDefault()
          }
        }}
      >
        <DialogHeader className="flex-row items-start gap-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
            <CirclePlus className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle>{mode === "create" ? "Tambah pilihan" : "Edit pilihan"}</DialogTitle>
            <DialogDescription>
              Di grup <span className="font-medium text-foreground">{group.name}</span>. Kode harus unik di dalam grup ini.
            </DialogDescription>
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

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_160px]">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Nama pilihan <RequiredMark />
                    </FormLabel>
                    <FormControl>
                      <Input {...field} autoFocus autoComplete="off" placeholder="Contoh: Telur Mata Sapi" maxLength={100} disabled={isSubmitting} className="h-11 rounded-xl" />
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
                        placeholder="TELUR"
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

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_160px]">
              <FormField
                control={form.control}
                name="additional_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Harga tambahan</FormLabel>
                    <div className="relative">
                      <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                        Rp
                      </span>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => field.onChange(formatRupiahInput(event.target.value))}
                          inputMode="decimal"
                          autoComplete="off"
                          placeholder="0"
                          disabled={isSubmitting}
                          className="h-11 rounded-xl pl-10 text-right font-medium tabular-nums"
                        />
                      </FormControl>
                    </div>
                    <FormDescription>{isFree ? "Gratis: tidak menambah harga menu." : "Ditambahkan ke harga menu setiap kali dipilih."}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
            </div>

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
                    <Textarea {...field} rows={2} placeholder="Keterangan (opsional)" maxLength={DESCRIPTION_MAX_LENGTH} disabled={isSubmitting} className="min-h-20 resize-y rounded-xl" />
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
                    <FormDescription>{field.value ? "Ditawarkan kepada pelanggan." : "Disembunyikan, misalnya sedang habis."}</FormDescription>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} disabled={isSubmitting} className="data-checked:bg-brand" />
                  </FormControl>
                </FormItem>
              )}
            />

            <DialogFooter className="pt-1">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting} className="h-10 rounded-xl px-4">
                Batal
              </Button>
              <Button type="submit" disabled={isSubmitting || (mode === "edit" && !isDirty)} className="h-10 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none">
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan pilihan" : "Simpan perubahan"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}

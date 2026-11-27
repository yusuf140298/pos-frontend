import { useRef, useState, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Info, Loader2, RefreshCw, Save, UtensilsCrossed } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { Link } from "react-router-dom"
import { toast } from "sonner"
import { z } from "zod"

import { ImagePickerField } from "@/components/shared/image-picker-field"
import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { RequiredMark } from "@/features/menus/components/menu-list-ui"
import { OptionGroupAssignment } from "@/features/menus/components/option-group-assignment"
import { menuTypes } from "@/features/menus/config/menu-types"
import { useMenuCategoryOptions, useOptionGroupOptions } from "@/features/menus/hooks/use-menu-options"
import {
  describeMenuError,
  MAX_MENU_PRICE,
  MENU_CODE_MESSAGE,
  MENU_CODE_PATTERN,
  parseSortOrder,
  squish,
  translateMenuFieldError,
} from "@/features/menus/lib/menu-errors"
import { saveWithImage, type SaveStep } from "@/features/menus/lib/save-with-image"
import { useImageDraft } from "@/hooks/use-image-draft"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { decimalToRupiahInput, formatRupiahInput, rupiahInputToDecimal } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { menuService } from "@/services/menu.service"
import { isApiError } from "@/types/api"
import type { Menu, MenuOptionGroup, MenuPayload } from "@/types/menu"

const NAME_MAX_LENGTH = 150
const DESCRIPTION_MAX_LENGTH = 2000
const inputClassName = "h-11 rounded-xl"

const schema = z.object({
  menu_category_id: z.string().regex(/^\d+$/, "Pilih kategori menu."),
  code: z
    .string()
    .trim()
    .min(1, "Kode menu wajib diisi.")
    .max(50, "Kode maksimal 50 karakter.")
    .transform((value) => value.toUpperCase())
    .pipe(z.string().regex(MENU_CODE_PATTERN, MENU_CODE_MESSAGE)),
  name: z.string().trim().min(1, "Nama menu wajib diisi.").max(NAME_MAX_LENGTH, `Nama maksimal ${NAME_MAX_LENGTH} karakter.`),
  menu_type: z.enum(["FOOD", "BEVERAGE"]),
  price: z
    .string()
    .min(1, "Harga jual wajib diisi.")
    .refine((value) => {
      const amount = Number(rupiahInputToDecimal(value))

      return Number.isFinite(amount) && amount >= 0 && amount <= MAX_MENU_PRICE
    }, "Harga jual tidak valid."),
  description: z.string().trim().max(DESCRIPTION_MAX_LENGTH, `Deskripsi maksimal ${DESCRIPTION_MAX_LENGTH} karakter.`),
  sort_order: z.string().regex(/^\d*$/, "Urutan harus bilangan bulat 0 atau lebih."),
  is_active: z.boolean(),
  is_available: z.boolean(),
})

type FormInput = z.input<typeof schema>
type FormOutput = z.output<typeof schema>

const serverFields = ["menu_category_id", "code", "name", "menu_type", "price", "description", "sort_order"] as const

const failureTitles: Record<SaveStep, string> = {
  create: "Menu gagal ditambahkan",
  update: "Data menu gagal disimpan",
  "image-upload": "Gambar gagal diunggah",
  "image-delete": "Gambar gagal dihapus",
  "option-groups": "Menu tambahan & pendukung gagal disimpan",
}

function toFormValues(menu: Menu | null): FormInput {
  return {
    menu_category_id: menu?.category ? String(menu.category.id) : "",
    code: menu?.code ?? "",
    name: menu?.name ?? "",
    menu_type: menu?.menu_type ?? "FOOD",
    price: decimalToRupiahInput(menu?.price),
    description: menu?.description ?? "",
    sort_order: String(menu?.sort_order ?? 0),
    is_active: menu?.is_active ?? true,
    is_available: menu?.is_available ?? true,
  }
}

/** Ids sent to the API: active groups only, in order (the API refuses inactive groups). */
function activeGroupIds(groups: MenuOptionGroup[]): number[] {
  return groups.filter((group) => group.is_active).map((group) => group.id)
}

interface MenuFormProps {
  /** The menu to edit (with option_groups), or null to create one. */
  menu: Menu | null
  cancelHref: string
  /** Category preselected for a new menu (the list's category filter). */
  defaultCategoryId?: number | null
  onSaved: (menu: Menu) => void
}

/**
 * Create / edit form for a sales menu: image, category, code, name, type, selling price,
 * availability, and the add-on / condiment groups offered with it. Leaving with unsaved
 * changes asks first.
 */
export function MenuForm({ menu, cancelHref, defaultCategoryId = null, onSaved }: MenuFormProps) {
  const mode = menu ? "edit" : "create"
  const { can } = useAuth()
  const canManageGroups = can("menus.manage_option_groups")
  const categories = useMenuCategoryOptions()
  const optionGroups = useOptionGroupOptions()

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: { ...toFormValues(menu), ...(!menu && defaultCategoryId ? { menu_category_id: String(defaultCategoryId) } : {}) },
    mode: "onTouched",
  })
  const image = useImageDraft(menu?.image_url ?? null)

  const initialGroups = menu?.option_groups ?? []
  const [assignedGroups, setAssignedGroups] = useState<MenuOptionGroup[]>(initialGroups)
  const [savedGroupIds, setSavedGroupIds] = useState(() => activeGroupIds(initialGroups).join(","))
  const groupsChanged = activeGroupIds(assignedGroups).join(",") !== savedGroupIds || assignedGroups.some((group) => !group.is_active)

  const [savedMenu, setSavedMenu] = useState<Menu | null>(menu)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  const submitErrorRef = useRef<HTMLParagraphElement>(null)

  const { isSubmitting, isDirty } = form.formState
  const hasChanges = isDirty || image.hasChanges || groupsChanged
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)
  const [description, isActive] = useWatch({ control: form.control, name: ["description", "is_active"] })

  const categoryItems = categories.items.filter((category) => category.is_active || category.id === menu?.category?.id)
  const currentCategoryMissing = menu?.category && !categoryItems.some((category) => category.id === menu.category?.id)

  const handleSubmit = async (values: FormOutput) => {
    setSubmitError(null)
    setImageError(null)

    const payload: MenuPayload = {
      menu_category_id: Number(values.menu_category_id),
      code: values.code,
      name: squish(values.name),
      menu_type: values.menu_type,
      price: rupiahInputToDecimal(values.price),
      description: values.description === "" ? null : values.description,
      sort_order: parseSortOrder(values.sort_order),
      is_active: values.is_active,
      is_available: values.is_available,
    }

    const groupIds = activeGroupIds(assignedGroups)
    const shouldSyncGroups = canManageGroups && (mode === "create" ? groupIds.length > 0 : groupsChanged)

    const result = await saveWithImage({
      service: menuService,
      record: savedMenu,
      payload,
      hasFieldChanges: isDirty,
      image: image.draft,
      afterSave: shouldSyncGroups
        ? async (record) => {
            const groups = await menuService.syncOptionGroups(record.id, groupIds)

            return { ...record, option_groups: groups, option_groups_count: groups.length }
          }
        : undefined,
    })

    if (result.ok) {
      toast.success(mode === "create" ? "Menu berhasil ditambahkan" : "Data menu disimpan", { id: "menu-save", description: `${result.record.code} · ${result.record.name}` })
      allowNextNavigation()
      onSaved(result.record)

      return
    }

    // Some steps succeeded: keep only what failed pending, so a retry resends just that.
    if (result.record) {
      setSavedMenu(result.record)
      form.reset(toFormValues(result.record))
    }

    if (result.completedSteps.includes("image-upload") || result.completedSteps.includes("image-delete") || (result.completedSteps.includes("create") && image.draft.kind === "replace")) {
      image.reset()
    }

    if (result.completedSteps.includes("option-groups")) {
      setSavedGroupIds(groupIds.join(","))
    }

    const { error } = result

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

    const groupError = isApiError(error) && error.status === 422 ? Object.entries(error.errors).find(([key]) => key.startsWith("option_group_ids")) : undefined
    const savedNote = result.record ? " Data menu lainnya sudah tersimpan." : ""
    const message = groupError
      ? `${translateMenuFieldError(groupError[0], groupError[1][0] ?? "")}${savedNote}`
      : `${describeMenuError(error, "menu", "Silakan coba lagi.")}${savedNote}`

    setSubmitError(message)
    toast.error(failureTitles[result.failedStep], { id: "menu-save", description: message })
    window.requestAnimationFrame(() => submitErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }))
  }

  return (
    <>
      <Form {...form}>
        <form noValidate aria-busy={isSubmitting} onSubmit={(event) => form.handleSubmit(handleSubmit)(event)} className="@container/menu min-w-0 rounded-2xl border border-border bg-card shadow-soft">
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

            <FormSection title="Gambar menu" description="Ditampilkan di layar kasir dan daftar menu.">
              <ImagePickerField
                draft={image.draft}
                previewUrl={image.previewUrl}
                hasServerImage={Boolean(savedMenu?.image_url)}
                labels={{ noun: "gambar", owner: "menu" }}
                placeholder={<UtensilsCrossed className="size-10 text-stone-300" aria-hidden="true" />}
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
            </FormSection>

            <Separator />

            <FormSection title="Informasi menu" description="Kategori dan jenis menentukan pengelompokan di layar kasir.">
              <div className="grid grid-cols-1 gap-5 @xl/menu:grid-cols-2">
                <FormField
                  control={form.control}
                  name="menu_category_id"
                  render={({ field: { name, value, onChange, onBlur, ref } }) => (
                    <FormItem>
                      <FormLabel>
                        Kategori <RequiredMark />
                      </FormLabel>
                      <Select name={name} value={value} onValueChange={onChange} disabled={isSubmitting || categories.status === "loading"}>
                        <FormControl>
                          <SelectTrigger ref={ref} onBlur={onBlur} className="h-11 w-full rounded-xl">
                            <SelectValue placeholder={categories.status === "loading" ? "Memuat…" : "Pilih kategori menu"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {categoryItems.map((category) => (
                            <SelectItem key={category.id} value={String(category.id)}>
                              {category.name}
                              <span className="font-mono text-xs font-normal text-muted-foreground"> · {category.code}</span>
                              {!category.is_active && <span className="text-xs font-normal text-amber-700"> · nonaktif</span>}
                            </SelectItem>
                          ))}
                          {currentCategoryMissing && menu?.category && (
                            <SelectItem value={String(menu.category.id)}>
                              {menu.category.name}
                              <span className="font-mono text-xs font-normal text-muted-foreground"> · {menu.category.code}</span>
                            </SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                      {categories.status === "error" && (
                        <button type="button" onClick={categories.retry} className="inline-flex items-center gap-1 text-xs font-medium text-red-700 underline-offset-4 hover:underline">
                          <RefreshCw className="size-3" aria-hidden="true" />
                          Daftar kategori gagal dimuat, coba lagi
                        </button>
                      )}
                      {categories.status === "forbidden" && <p className="text-xs text-muted-foreground">Akun Anda tidak dapat melihat daftar kategori menu.</p>}
                      {categories.status === "success" && !categories.items.some((category) => category.is_active) && !menu && (
                        <p className="text-xs text-amber-700">
                          Belum ada kategori aktif.{" "}
                          <Link to="/menu-categories" className="font-medium text-brand-dark underline-offset-4 hover:underline">
                            Tambahkan kategori menu
                          </Link>
                        </p>
                      )}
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
                        Kode menu <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                          autoComplete="off"
                          autoCapitalize="characters"
                          spellCheck={false}
                          placeholder="NSG-01"
                          maxLength={50}
                          disabled={isSubmitting}
                          className={cn(inputClassName, "font-mono uppercase")}
                        />
                      </FormControl>
                      <FormDescription>Huruf, angka, tanda hubung, atau garis bawah tanpa spasi.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="@xl/menu:col-span-2">
                      <FormLabel>
                        Nama menu <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" placeholder="Contoh: Nasi Goreng Spesial" maxLength={NAME_MAX_LENGTH} disabled={isSubmitting} className={inputClassName} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="menu_type"
                  render={({ field }) => (
                    <FormItem className="@xl/menu:col-span-2">
                      <FormLabel>
                        Jenis menu <RequiredMark />
                      </FormLabel>
                      <div role="radiogroup" aria-label="Jenis menu" className="grid grid-cols-2 gap-3">
                        {menuTypes.map((type) => {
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
                                "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                isSelected ? "border-brand bg-brand-light/50" : "border-border hover:bg-stone-50",
                              )}
                            >
                              <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset", type.badgeClassName)}>
                                <Icon className="size-4.5" aria-hidden="true" />
                              </span>
                              <span className="min-w-0">
                                <span className="block text-sm font-semibold text-foreground">{type.label}</span>
                                <span className="block truncate text-xs text-muted-foreground">{type.description}</span>
                              </span>
                            </button>
                          )
                        })}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="@xl/menu:col-span-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <FormLabel>Deskripsi</FormLabel>
                        <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                          {description.length}/{DESCRIPTION_MAX_LENGTH}
                        </span>
                      </div>
                      <FormControl>
                        <Textarea {...field} rows={3} placeholder="Isi, porsi, atau rasa (opsional)" maxLength={DESCRIPTION_MAX_LENGTH} disabled={isSubmitting} className="min-h-24 resize-y rounded-xl" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </FormSection>

            <Separator />

            <FormSection title="Harga & ketersediaan" description="Harga jual ke pelanggan. Harga menu tambahan dihitung terpisah per pilihan.">
              <div className="grid grid-cols-1 gap-5 @xl/menu:grid-cols-2">
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Harga jual <RequiredMark />
                      </FormLabel>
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
                            className={cn(inputClassName, "pl-10 text-right font-medium tabular-nums")}
                          />
                        </FormControl>
                      </div>
                      <FormDescription>Titik ditambahkan otomatis, koma untuk desimal.</FormDescription>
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
                        <Input {...field} onChange={(event) => field.onChange(event.target.value.replace(/\D/g, ""))} inputMode="numeric" maxLength={7} disabled={isSubmitting} className={cn(inputClassName, "tabular-nums")} />
                      </FormControl>
                      <FormDescription>Angka kecil tampil lebih dulu di kategorinya.</FormDescription>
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
                        <FormDescription>{field.value ? "Menu dijual." : "Menu tidak dijual lagi; datanya tetap tersimpan."}</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} disabled={isSubmitting} className="data-checked:bg-brand" />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="is_available"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-4 rounded-xl border border-border bg-stone-50/70 px-4 py-3.5">
                      <div className="space-y-0.5">
                        <FormLabel className="cursor-pointer">Tersedia hari ini</FormLabel>
                        <FormDescription>{!isActive ? "Tidak berpengaruh selama menu nonaktif." : field.value ? "Bisa dipesan sekarang." : "Ditandai habis; tidak bisa dipesan."}</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} disabled={isSubmitting} className="data-checked:bg-emerald-600" />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </FormSection>

            <Separator />

            <FormSection title="Menu tambahan & pendukung" description="Grup pilihan yang ditawarkan saat menu ini dipesan, sesuai urutan di sini.">
              <OptionGroupAssignment assigned={assignedGroups} onChange={setAssignedGroups} available={optionGroups} canManage={canManageGroups} disabled={isSubmitting} />
            </FormSection>
          </div>

          <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/menu:flex-row @xl/menu:items-center @xl/menu:justify-between">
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
            <div className="flex gap-2 @xl/menu:shrink-0">
              <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/menu:flex-none">
                <Link to={cancelHref}>Batal</Link>
              </Button>
              <Button type="submit" disabled={isSubmitting || (mode === "edit" && !hasChanges)} className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/menu:flex-none">
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan menu" : "Simpan perubahan"}
              </Button>
            </div>
          </div>
        </form>
      </Form>

      <UnsavedChangesDialog blocker={blocker} />
    </>
  )
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 @3xl/menu:grid-cols-[220px_minmax(0,1fr)] @3xl/menu:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

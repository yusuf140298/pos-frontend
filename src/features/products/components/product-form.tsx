import { useEffect, useRef, useState, type ReactNode } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { CircleAlert, Info, Loader2, Package, PencilLine, RefreshCw, Save, Sparkles } from "lucide-react"
import { useForm, useWatch, type ControllerRenderProps } from "react-hook-form"
import { Link } from "react-router-dom"
import { toast } from "sonner"

import { ImagePickerField } from "@/components/shared/image-picker-field"
import { UnsavedChangesDialog } from "@/components/shared/unsaved-changes-dialog"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import {
  useProductReferenceOptions,
  type ProductReferenceOptions,
  type ReferenceOption,
} from "@/features/products/hooks/use-product-reference-options"
import { useAutoProductCode } from "@/features/products/hooks/use-auto-product-code"
import { acceptsCategory, inventoryTypes, itemTypes } from "@/features/products/lib/inventory-types"
import { describeProductError, translateProductFieldError } from "@/features/products/lib/product-errors"
import { saveProduct, type ProductSaveStep } from "@/features/products/lib/save-product"
import {
  DESCRIPTION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  productFieldNames,
  productSchema,
  toProductFormValues,
  toProductPayload,
  type ProductFormValues,
} from "@/features/products/schemas/product-schema"
import { useImageDraft } from "@/hooks/use-image-draft"
import { useUnsavedChangesGuard } from "@/hooks/use-unsaved-changes-guard"
import { formatRupiah, formatRupiahInput } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { isApiError } from "@/types/api"
import type { ItemType, Product } from "@/types/product"

interface ProductFormProps {
  /** The product to edit, or null to create one. */
  product: Product | null
  /** Where "Batal" goes: the list, with its previous filters. */
  cancelHref: string
  /** Type preselected for a new item (e.g. from the list's type filter). */
  initialType?: ItemType
  onSaved: (product: Product) => void
}

const failureTitles: Record<ProductSaveStep, string> = {
  create: "Barang gagal ditambahkan",
  update: "Data barang gagal disimpan",
  "image-upload": "Gambar gagal diunggah",
  "image-delete": "Gambar gagal dihapus",
}

const inputClassName = "h-11 rounded-xl"

/**
 * Create / edit form for a product: image, category and code, name, unit, purchase price and
 * status. New products get an automatic code from their category (can be switched to manual).
 * Leaving with unsaved changes asks first.
 */
export function ProductForm({ product, cancelHref, onSaved, initialType = "RAW_MATERIAL" }: ProductFormProps) {
  const mode = product ? "edit" : "create"
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: toProductFormValues(product, initialType),
    mode: "onTouched",
  })
  const image = useImageDraft(product?.image_url ?? null)
  const { categories, units } = useProductReferenceOptions()

  const [submitError, setSubmitError] = useState<string | null>(null)
  const [imageError, setImageError] = useState<string | null>(null)
  /** Server state after a partial save, so a retry only resends what failed. */
  const [savedProduct, setSavedProduct] = useState<Product | null>(product)
  const submitErrorRef = useRef<HTMLParagraphElement>(null)

  const { isSubmitting, isDirty } = form.formState
  const hasChanges = isDirty || image.hasChanges
  const { blocker, allowNextNavigation } = useUnsavedChangesGuard(hasChanges && !isSubmitting)

  const [description, unitId, categoryId, inventoryType, notes] = useWatch({ control: form.control, name: ["description", "unit_id", "category_id", "inventory_type", "notes"] })
  const unitAbbreviation = units.items.find((unit) => String(unit.id) === unitId)?.shortName ?? product?.unit?.abbreviation
  const isRawMaterial = inventoryType === "RAW_MATERIAL"
  /** Categories an item of the chosen type may use: that type or GENERAL. */
  const typeCategories = { ...categories, items: categories.items.filter((category) => acceptsCategory(inventoryType, category.inventoryType)) }

  const changeType = (next: ItemType) => {
    form.setValue("inventory_type", next, { shouldDirty: true })
    const category = categories.items.find((option) => String(option.id) === form.getValues("category_id"))

    // A category of the other type cannot be kept (the API refuses it).
    if (category && !acceptsCategory(next, category.inventoryType)) {
      form.setValue("category_id", "", { shouldDirty: true })
    }
  }

  /** New products get "<category code>-<number>" automatically; existing codes are never rewritten. */
  const [isAutoCode, setIsAutoCode] = useState(mode === "create")
  const selectedCategory = categories.items.find((category) => String(category.id) === categoryId)
  const autoCode = useAutoProductCode(selectedCategory ? { id: selectedCategory.id, code: selectedCategory.shortName } : null, isAutoCode)

  // Mirror the suggestion into the form (empty while it is being generated or without a category).
  useEffect(() => {
    if (isAutoCode) {
      form.setValue("code", autoCode.code ?? "", { shouldDirty: true, shouldValidate: autoCode.code !== null })
    }
  }, [isAutoCode, autoCode.code, form])

  const handleSubmit = async (values: ProductFormValues) => {
    setSubmitError(null)
    setImageError(null)

    const result = await saveProduct({
      product: savedProduct,
      payload: toProductPayload(values),
      hasFieldChanges: isDirty,
      image: image.draft,
    })

    if (result.ok) {
      toast.success(mode === "create" ? "Barang berhasil ditambahkan" : "Data barang disimpan", {
        id: "product-save",
        description: `${result.product.code} · ${result.product.name}`,
      })
      allowNextNavigation()
      onSaved(result.product)

      return
    }

    // Fields saved but the image step failed: keep only the image change pending.
    if (result.product) {
      setSavedProduct(result.product)
      form.reset(toProductFormValues(result.product))
    }

    const { error } = result

    if (isApiError(error) && error.status === 422) {
      let isFirst = true

      for (const field of productFieldNames) {
        const message = error.errors[field]?.[0]

        if (message) {
          form.setError(field, { type: "server", message: translateProductFieldError(field, message) }, { shouldFocus: isFirst })
          isFirst = false
        }
      }

      if (isAutoCode && /already been taken/i.test(error.errors.code?.[0] ?? "")) {
        form.setError("code", { type: "server", message: "Kode ini baru saja dipakai barang lain. Kode baru sudah dibuat, silakan simpan lagi." })
        autoCode.regenerate(autoCode.sequence ?? undefined)
      }

      if (error.errors.image?.[0]) {
        setImageError(translateProductFieldError("image", error.errors.image[0]))
      }
    }

    const savedNote = result.completedSteps.includes("update") ? " Data barang lainnya sudah tersimpan." : ""
    const message = `${describeProductError(error, "Silakan coba lagi.")}${savedNote}`
    setSubmitError(message)
    toast.error(failureTitles[result.failedStep], { id: "product-save", description: message })
    window.requestAnimationFrame(() => submitErrorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }))
  }

  return (
    <>
      <Form {...form}>
        <form
          noValidate
          aria-busy={isSubmitting}
          onSubmit={(event) => form.handleSubmit(handleSubmit)(event)}
          className="@container/product min-w-0 rounded-2xl border border-border bg-card shadow-soft"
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

            <FormSection title="Gambar barang" description="Ditampilkan di daftar barang dan layar kasir.">
              <ImagePickerField
                draft={image.draft}
                previewUrl={image.previewUrl}
                hasServerImage={Boolean(savedProduct?.image_url)}
                labels={{ noun: "gambar", owner: "barang" }}
                placeholder={<Package className="size-10 text-stone-300" aria-hidden="true" />}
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

            <FormSection title="Jenis barang" description="Menentukan di mana data barang dicatat. Bisa diubah selama barang belum punya riwayat stok, resep, atau aset.">
              <FormField
                control={form.control}
                name="inventory_type"
                render={({ field }) => (
                  <FormItem>
                    <div role="radiogroup" aria-label="Jenis barang" className="grid gap-3 @xl/product:grid-cols-2">
                      {itemTypes.map((type) => {
                        const info = inventoryTypes[type]
                        const Icon = info.icon
                        const isSelected = field.value === type

                        return (
                          <button
                            key={type}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            disabled={isSubmitting}
                            onClick={() => changeType(type)}
                            className={cn(
                              "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                              isSelected ? "border-brand bg-brand-light/50 ring-1 ring-brand" : "border-border hover:bg-stone-50",
                            )}
                          >
                            <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-lg", isSelected ? "bg-brand text-white" : "bg-stone-100 text-stone-500")}>
                              <Icon className="size-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-foreground">{info.label}</span>
                              <span className="mt-0.5 block text-xs text-muted-foreground">{info.description}</span>
                            </span>
                          </button>
                        )
                      })}
                    </div>
                    {mode === "edit" && product && field.value !== product.inventory_type && (
                      <FormDescription className="text-amber-700">
                        Mengubah jenis ditolak server bila barang sudah punya riwayat stok, dipakai resep, atau sudah punya aset terdaftar.
                      </FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </FormSection>

            <Separator />

            <FormSection title="Informasi barang" description="Kategori menentukan kode barang otomatis. Hanya kategori yang sesuai jenis barang (atau Umum) yang ditampilkan.">
              <div className="grid grid-cols-1 gap-5 @xl/product:grid-cols-2">
                <FormField
                  control={form.control}
                  name="category_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Kategori <RequiredMark />
                      </FormLabel>
                      <ReferenceSelect
                        field={field}
                        options={typeCategories}
                        current={product?.category ? { id: product.category.id, name: product.category.name, shortName: product.category.code, isActive: product.category.is_active } : null}
                        placeholder={typeCategories.items.length === 0 && categories.status === "success" ? `Belum ada kategori ${inventoryTypes[inventoryType].label.toLowerCase()}` : "Pilih kategori"}
                        entityLabel="kategori"
                        manageHref="/categories"
                        disabled={isSubmitting}
                      />
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field, fieldState }) => (
                    <FormItem>
                      <div className="flex items-center justify-between gap-3">
                        <FormLabel>
                          Kode barang <RequiredMark />
                        </FormLabel>
                        {mode === "create" && (
                          <button
                            type="button"
                            onClick={() => {
                              form.clearErrors("code")
                              setIsAutoCode((current) => !current)
                            }}
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-1 rounded-md text-xs font-medium text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                          >
                            {isAutoCode ? <PencilLine className="size-3.5" aria-hidden="true" /> : <Sparkles className="size-3.5" aria-hidden="true" />}
                            {isAutoCode ? "Isi manual" : "Buat otomatis"}
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <FormControl>
                          <Input
                            {...field}
                            readOnly={isAutoCode}
                            autoComplete="off"
                            spellCheck={false}
                            placeholder={isAutoCode ? (selectedCategory ? "Membuat kode…" : "Pilih kategori dulu") : "BRG-0001"}
                            maxLength={50}
                            disabled={isSubmitting}
                            className={cn(inputClassName, "font-mono", isAutoCode && "cursor-default bg-stone-50 pr-10")}
                          />
                        </FormControl>
                        {isAutoCode && autoCode.status === "loading" && (
                          <Loader2 aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
                        )}
                        {isAutoCode && autoCode.status === "ready" && (
                          <Sparkles aria-hidden="true" className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-brand animate-in fade-in-0 zoom-in-50 duration-200" />
                        )}
                      </div>
                      <FormDescription aria-live="polite">
                        {!isAutoCode ? (
                          "SKU atau barcode, tanpa spasi."
                        ) : autoCode.status === "ready" && selectedCategory ? (
                          <>
                            Otomatis dari kategori <span className="font-mono font-medium text-foreground">{selectedCategory.shortName}</span>, barang
                            ke-{autoCode.sequence}.
                          </>
                        ) : autoCode.status === "error" ? (
                          <span className="text-red-700">
                            {autoCode.error ?? "Kode gagal dibuat."}{" "}
                            <button type="button" onClick={() => autoCode.regenerate()} className="font-medium text-brand-dark underline-offset-4 hover:underline">
                              Coba lagi
                            </button>
                          </span>
                        ) : (
                          "Dibuat dari kode kategori dan jumlah barang di kategori tersebut."
                        )}
                      </FormDescription>
                      {(!isAutoCode || fieldState.error?.type === "server") && <FormMessage />}
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem className="@xl/product:col-span-2">
                      <FormLabel>
                        Nama barang <RequiredMark />
                      </FormLabel>
                      <FormControl>
                        <Input {...field} autoComplete="off" placeholder="Contoh: Indomie Goreng 85 g" maxLength={NAME_MAX_LENGTH} disabled={isSubmitting} className={inputClassName} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem className="@xl/product:col-span-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <FormLabel>Deskripsi</FormLabel>
                        <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                          {description.length}/{DESCRIPTION_MAX_LENGTH}
                        </span>
                      </div>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={3}
                          placeholder="Varian, ukuran, atau catatan lain (opsional)"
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
                  name="notes"
                  render={({ field }) => (
                    <FormItem className="@xl/product:col-span-2">
                      <div className="flex items-baseline justify-between gap-3">
                        <FormLabel>Catatan</FormLabel>
                        <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                          {notes.length}/{DESCRIPTION_MAX_LENGTH}
                        </span>
                      </div>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={2}
                          placeholder={isRawMaterial ? "Contoh: beli per dus isi 40 (opsional)" : "Contoh: garansi 1 tahun (opsional)"}
                          maxLength={DESCRIPTION_MAX_LENGTH}
                          disabled={isSubmitting}
                          className="min-h-20 resize-y rounded-xl"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </FormSection>

            <Separator />

            <FormSection
              title={isRawMaterial ? "Satuan, harga & stok minimum" : "Satuan & harga"}
              description={
                isRawMaterial
                  ? "Stok dan harga modal selalu dicatat dalam satuan dasar. Satuan beli dan satuan pakai harus punya konversi ke satuan dasar."
                  : "Barang inventaris tidak punya stok; setiap unitnya dicatat di Aset Inventaris."
              }
            >
              <div className="grid grid-cols-1 gap-5 @xl/product:grid-cols-2">
                <FormField
                  control={form.control}
                  name="unit_id"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Satuan dasar <RequiredMark />
                      </FormLabel>
                      <ReferenceSelect
                        field={field}
                        options={units}
                        current={product?.unit ? { id: product.unit.id, name: product.unit.name, shortName: product.unit.abbreviation, isActive: product.unit.is_active } : null}
                        placeholder="Pilih satuan"
                        entityLabel="satuan"
                        manageHref="/units"
                        disabled={isSubmitting}
                      />
                      {isRawMaterial && <FormDescription>Satuan stok, harga modal, dan kartu stok. Tidak bisa diganti setelah ada riwayat stok.</FormDescription>}
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {isRawMaterial ? "Harga beli" : "Harga"} <RequiredMark />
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
                            className={cn(inputClassName, "pr-16 pl-10 text-right font-medium tabular-nums")}
                          />
                        </FormControl>
                        {unitAbbreviation && (
                          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground">
                            / {unitAbbreviation}
                          </span>
                        )}
                      </div>
                      <FormDescription>Harga acuan per satuan dasar (bukan harga modal). Titik ditambahkan otomatis, koma untuk desimal.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {isRawMaterial && (
                  <>
                    <FormField
                      control={form.control}
                      name="purchase_unit_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Satuan beli</FormLabel>
                          <ReferenceSelect
                            field={field}
                            options={units}
                            current={product?.purchase_unit ? { id: product.purchase_unit.id, name: product.purchase_unit.name, shortName: product.purchase_unit.abbreviation, isActive: product.purchase_unit.is_active } : null}
                            placeholder="Sama dengan satuan dasar"
                            entityLabel="satuan"
                            manageHref="/units"
                            noneLabel="Sama dengan satuan dasar"
                            disabled={isSubmitting}
                          />
                          <FormDescription>Satuan bawaan saat barang masuk, mis. dus.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="usage_unit_id"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Satuan pakai</FormLabel>
                          <ReferenceSelect
                            field={field}
                            options={units}
                            current={product?.usage_unit ? { id: product.usage_unit.id, name: product.usage_unit.name, shortName: product.usage_unit.abbreviation, isActive: product.usage_unit.is_active } : null}
                            placeholder="Sama dengan satuan dasar"
                            entityLabel="satuan"
                            manageHref="/units"
                            noneLabel="Sama dengan satuan dasar"
                            disabled={isSubmitting}
                          />
                          <FormDescription>Satuan bawaan di resep, mis. gram.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="minimum_stock"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Stok minimum</FormLabel>
                          <div className="relative">
                            <FormControl>
                              <Input {...field} inputMode="decimal" autoComplete="off" placeholder="Tidak diatur" disabled={isSubmitting} className={cn(inputClassName, "pr-16 tabular-nums")} />
                            </FormControl>
                            {unitAbbreviation && (
                              <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-sm text-muted-foreground">
                                {unitAbbreviation}
                              </span>
                            )}
                          </div>
                          <FormDescription>Barang ditandai menipis bila stok sama atau di bawah angka ini.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    {product && product.inventory_type === "RAW_MATERIAL" && (
                      <div className="grid grid-cols-3 gap-3 rounded-xl border border-border bg-stone-50/70 p-3.5 text-sm @xl/product:col-span-2">
                        <StockFact label="Stok saat ini" value={`${quantityFormatter.format(product.stock)} ${product.unit?.abbreviation ?? ""}`} warning={product.is_low_stock ? "Menipis" : undefined} />
                        <StockFact label="Harga modal rata-rata" value={product.average_cost !== null ? formatRupiah(product.average_cost) : "Belum ada"} />
                        <StockFact label="Harga beli terakhir" value={product.last_purchase_cost !== null ? formatRupiah(product.last_purchase_cost) : "Belum ada"} />
                        <p className="col-span-3 text-xs text-muted-foreground">Hanya berubah lewat barang masuk, barang keluar, dan penyesuaian stok.</p>
                      </div>
                    )}
                  </>
                )}
                <FormField
                  control={form.control}
                  name="is_active"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center justify-between gap-4 rounded-xl border border-border bg-stone-50/70 px-4 py-3.5 @xl/product:col-span-2">
                      <div className="space-y-0.5">
                        <FormLabel className="cursor-pointer">Status aktif</FormLabel>
                        <FormDescription>
                          {field.value
                            ? isRawMaterial
                              ? "Bahan dapat dipakai di transaksi stok dan resep."
                              : "Barang dapat didaftarkan sebagai aset."
                            : "Barang tidak bisa dipilih di transaksi baru. Datanya tetap tersimpan."}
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
              </div>
            </FormSection>
          </div>

          <div className="sticky bottom-0 z-10 flex flex-col gap-3 rounded-b-2xl border-t border-border bg-card/95 px-5 py-4 backdrop-blur-sm sm:px-6 @xl/product:flex-row @xl/product:items-center @xl/product:justify-between">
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
            <div className="flex gap-2 @xl/product:shrink-0">
              <Button asChild variant="outline" className="h-11 flex-1 rounded-xl px-4 @xl/product:flex-none">
                <Link to={cancelHref}>Batal</Link>
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || (mode === "edit" && !hasChanges) || (isAutoCode && autoCode.status === "loading")}
                className="h-11 flex-1 gap-2 rounded-xl px-5 font-semibold shadow-brand disabled:shadow-none @xl/product:flex-none"
              >
                {isSubmitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
                {isSubmitting ? "Menyimpan…" : mode === "create" ? "Simpan barang" : "Simpan perubahan"}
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

const quantityFormatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 })

function StockFact({ label, value, warning }: { label: string; value: string; warning?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate font-semibold tabular-nums">
        {value}
        {warning && <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">{warning}</span>}
      </p>
    </div>
  )
}

function FormSection({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-5 @3xl/product:grid-cols-[220px_minmax(0,1fr)] @3xl/product:gap-8">
      <div>
        <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  )
}

const NONE_VALUE = "none"

interface ReferenceSelectProps {
  field: ControllerRenderProps<ProductFormValues, "category_id" | "unit_id" | "purchase_unit_id" | "usage_unit_id">
  options: ProductReferenceOptions
  /** The product's current value; kept selectable even when it is now inactive. */
  current: ReferenceOption | null
  placeholder: string
  entityLabel: string
  manageHref: string
  disabled: boolean
  /** Offers an empty choice with this label (stored as ""). */
  noneLabel?: string
}

/**
 * Category / unit picker. Offers active records only (the API rejects new inactive ones),
 * plus the product's current value so editing other fields never forces a change.
 */
function ReferenceSelect({
  field: { name, value, onChange, onBlur, ref },
  options,
  current,
  placeholder,
  entityLabel,
  manageHref,
  disabled,
  noneLabel,
}: ReferenceSelectProps) {
  const selectable = options.items.filter((option) => option.isActive || option.id === current?.id)

  if (current && !selectable.some((option) => option.id === current.id)) {
    selectable.unshift(current)
  }

  const isLoading = options.status === "loading"

  return (
    <>
      <Select
        name={name}
        value={noneLabel && value === "" ? NONE_VALUE : value}
        onValueChange={(next) => onChange(next === NONE_VALUE ? "" : next)}
        disabled={disabled || isLoading || (selectable.length === 0 && !noneLabel)}
      >
        <FormControl>
          <SelectTrigger ref={ref} onBlur={onBlur} className="h-11 rounded-xl">
            <SelectValue placeholder={isLoading ? "Memuat…" : placeholder} />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          {noneLabel && <SelectItem value={NONE_VALUE}>{noneLabel}</SelectItem>}
          {selectable.map((option) => (
            <SelectItem key={option.id} value={String(option.id)}>
              {option.name}
              <span className="font-mono text-xs font-normal text-muted-foreground"> · {option.shortName}</span>
              {!option.isActive && <span className="text-xs font-normal text-amber-700"> · nonaktif</span>}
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
        <p className="text-xs text-muted-foreground">Akun Anda tidak dapat melihat daftar {entityLabel}. Hubungi administrator.</p>
      )}
      {options.status === "success" && !options.items.some((option) => option.isActive) && !current && (
        <p className="text-xs text-amber-700">
          Belum ada {entityLabel} aktif.{" "}
          <Link to={manageHref} className="font-medium text-brand-dark underline-offset-4 hover:underline">
            Tambahkan {entityLabel}
          </Link>
          .
        </p>
      )}
    </>
  )
}

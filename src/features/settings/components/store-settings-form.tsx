import { useEffect, useRef, useState } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Eye } from "lucide-react"
import { useForm } from "react-hook-form"
import { toast } from "sonner"

import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { Textarea } from "@/components/ui/textarea"
import { SettingsSaveButton } from "@/features/settings/components/settings-save-button"
import { StoreLogoUploader } from "@/features/settings/components/store-logo-uploader"
import { useImageDraft } from "@/hooks/use-image-draft"
import { saveStoreSettings, type StoreSaveResult, type StoreSaveStep } from "@/features/settings/lib/save-store-settings"
import {
  storeSettingsSchema,
  toStoreSettingsFormValues,
  toUpdateStoreSettingsPayload,
  type StoreSettingsFormValues,
} from "@/features/settings/schemas/store-settings-schema"
import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"
import { isApiError } from "@/types/api"
import type { StoreSettings } from "@/types/store-settings"

interface StoreSettingsFormProps {
  settings: StoreSettings
  canEdit: boolean
  /** Re-fetches the settings from the backend. */
  reload: () => Promise<StoreSettings>
  /** Stores settings returned by a save when the re-fetch itself fails. */
  onSettingsChange: (settings: StoreSettings) => void
  /** Reports whether there are unsaved changes (e.g. for the tab indicator). */
  onDirtyChange?: (isDirty: boolean) => void
}

const fieldNames = ["store_name", "store_address", "store_phone"] as const

const stepLabels: Record<StoreSaveStep, string> = {
  info: "Informasi toko gagal disimpan",
  "logo-upload": "Logo gagal diunggah",
  "logo-delete": "Logo gagal dihapus",
}

function describeFailure(result: Extract<StoreSaveResult, { ok: false }>): string {
  const { error, completedSteps } = result
  let message = "Terjadi kesalahan. Silakan coba lagi."

  if (isApiError(error)) {
    message =
      error.status === 403
        ? "Anda tidak memiliki izin untuk mengubah pengaturan toko."
        : (error.errors.logo?.[0] ?? (error.message || message))
  }

  const saved = completedSteps.includes("info") ? " Informasi toko sudah tersimpan." : ""

  return `${message}${saved}`
}

export function StoreSettingsForm({ settings, canEdit, reload, onSettingsChange, onDirtyChange }: StoreSettingsFormProps) {
  const form = useForm<StoreSettingsFormValues>({
    resolver: zodResolver(storeSettingsSchema),
    defaultValues: toStoreSettingsFormValues(settings),
    mode: "onTouched",
  })
  const logo = useImageDraft(settings.store_logo_url)
  const { refresh: refreshBranding } = useStoreBranding()
  const [isSaving, setIsSaving] = useState(false)
  const isSavingRef = useRef(false)

  const isInfoDirty = form.formState.isDirty
  const hasChanges = isInfoDirty || logo.hasChanges
  const isLocked = !canEdit || isSaving

  useEffect(() => {
    onDirtyChange?.(hasChanges)
  }, [hasChanges, onDirtyChange])

  // Warn before leaving the page (reload, close tab) with unsaved changes.
  useEffect(() => {
    if (!hasChanges) {
      return
    }

    const handleBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", handleBeforeUnload)

    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasChanges])

  const discardChanges = () => {
    form.reset(toStoreSettingsFormValues(settings))
    logo.reset()
  }

  const syncFromServer = async (fallback: StoreSettings | null): Promise<StoreSettings | null> => {
    try {
      return await reload()
    } catch {
      if (fallback) {
        onSettingsChange(fallback)
      }

      return fallback
    }
  }

  const handleSave = async (values: StoreSettingsFormValues) => {
    if (isSavingRef.current) {
      return
    }

    isSavingRef.current = true
    setIsSaving(true)

    try {
      const result = await saveStoreSettings({
        info: isInfoDirty ? toUpdateStoreSettingsPayload(values) : null,
        logo: logo.draft,
      })

      const fresh = await syncFromServer(result.settings)

      // The sidebar, login page and page titles show the store name and logo.
      if (result.completedSteps.length > 0) {
        refreshBranding()
      }

      if (result.ok) {
        if (fresh) {
          form.reset(toStoreSettingsFormValues(fresh))
        }

        logo.reset()
        toast.success("Pengaturan toko berhasil disimpan", { id: "store-settings-save" })

        return
      }

      // Partially saved: keep what failed so the user can retry, sync what succeeded.
      if (result.completedSteps.includes("info") && fresh) {
        form.reset(toStoreSettingsFormValues(fresh))
      }

      if (result.failedStep === "info" && isApiError(result.error)) {
        for (const name of fieldNames) {
          const message = result.error.errors[name]?.[0]

          if (message) {
            form.setError(name, { type: "server", message })
          }
        }
      }

      toast.error(stepLabels[result.failedStep], { id: "store-settings-save", description: describeFailure(result) })
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  return (
    <Form {...form}>
      <form
        noValidate
        aria-busy={isSaving}
        onSubmit={(event) => form.handleSubmit(handleSave)(event)}
        className="@container/store min-w-0 rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6"
      >
        {!canEdit && (
          <p className="mb-6 flex items-center gap-2 rounded-xl border border-border bg-muted px-4 py-3 text-sm text-muted-foreground">
            <Eye className="size-4 shrink-0" aria-hidden="true" />
            Anda hanya memiliki akses lihat. Hubungi administrator untuk mengubah pengaturan toko.
          </p>
        )}

        <section aria-labelledby="store-logo-title" className="grid grid-cols-1 gap-5 @3xl/store:grid-cols-[200px_minmax(0,1fr)] @3xl/store:gap-8">
          <div>
            <h2 id="store-logo-title" className="text-[15px] font-semibold text-foreground">
              Logo toko
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Ditampilkan di aplikasi dan struk pembayaran.</p>
          </div>
          <StoreLogoUploader
            serverLogoUrl={settings.store_logo_url}
            draft={logo.draft}
            previewUrl={logo.previewUrl}
            onSelectFile={logo.selectFile}
            onRemove={logo.markForRemoval}
            onUndo={logo.reset}
            disabled={isLocked}
          />
        </section>

        <Separator className="my-6" />

        <section aria-labelledby="store-info-title" className="grid grid-cols-1 gap-5 @3xl/store:grid-cols-[200px_minmax(0,1fr)] @3xl/store:gap-8">
          <div>
            <h2 id="store-info-title" className="text-[15px] font-semibold text-foreground">
              Informasi toko
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">Nama, alamat, dan kontak yang dilihat pelanggan.</p>
          </div>

          <div className="grid grid-cols-1 gap-5 @lg/store:grid-cols-2">
            <FormField
              control={form.control}
              name="store_name"
              render={({ field }) => (
                <FormItem className="min-w-0 @lg/store:col-span-2">
                  <FormLabel>Nama toko</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder="Contoh: Toko Maju Jaya" maxLength={150} disabled={isLocked} className="h-11 rounded-xl" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="store_phone"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Nomor telepon</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="Contoh: 021 555 0101"
                      disabled={isLocked}
                      className="h-11 rounded-xl"
                    />
                  </FormControl>
                  <FormDescription>Spasi dan tanda hubung akan dihapus otomatis.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="store_address"
              render={({ field }) => (
                <FormItem className="min-w-0 @lg/store:col-span-2">
                  <FormLabel>Alamat toko</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      rows={3}
                      placeholder="Jalan, nomor, kota, kode pos"
                      maxLength={1000}
                      disabled={isLocked}
                      className="min-h-24 resize-y rounded-xl"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </section>

        {canEdit && <SettingsSaveButton hasChanges={hasChanges} isSaving={isSaving} onDiscard={discardChanges} className="mt-8" />}
      </form>
    </Form>
  )
}

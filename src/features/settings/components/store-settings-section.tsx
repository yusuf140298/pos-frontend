import { CircleAlert, RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { StoreSettingsForm } from "@/features/settings/components/store-settings-form"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { storeSettingsService } from "@/services/store-settings.service"

interface StoreSettingsSectionProps {
  onDirtyChange: (isDirty: boolean) => void
}

/**
 * Loads the store settings from the backend and renders the form once they are available.
 */
export function StoreSettingsSection({ onDirtyChange }: StoreSettingsSectionProps) {
  const { can } = useAuth()
  const { status, data, error, reload, setData } = useApiResource(storeSettingsService.getStoreSettings)

  if (status === "loading") {
    return (
      <div className="space-y-6 rounded-2xl border border-border bg-card p-6" aria-busy="true" aria-label="Memuat pengaturan toko">
        <div className="flex gap-4">
          <Skeleton className="size-32 rounded-2xl" />
          <Skeleton className="h-32 flex-1 rounded-2xl" />
        </div>
        <Skeleton className="h-11 rounded-xl" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-11 rounded-xl" />
          <Skeleton className="h-11 rounded-xl" />
        </div>
        <Skeleton className="h-24 rounded-xl" />
      </div>
    )
  }

  if (status === "error" || !data) {
    const isForbidden = error?.status === 403

    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">
            {isForbidden ? "Anda tidak memiliki akses ke pengaturan toko" : "Pengaturan toko tidak dapat dimuat"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">{error?.message}</p>
        </div>
        {!isForbidden && (
          <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={() => void reload().catch(() => undefined)}>
            <RefreshCw className="size-4" aria-hidden="true" />
            Coba lagi
          </Button>
        )}
      </div>
    )
  }

  return (
    <StoreSettingsForm
      settings={data}
      canEdit={can("settings.update")}
      reload={reload}
      onSettingsChange={setData}
      onDirtyChange={onDirtyChange}
    />
  )
}

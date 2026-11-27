import type { ImageDraft } from "@/hooks/use-image-draft"
import { storeSettingsService } from "@/services/store-settings.service"
import type { StoreSettings, UpdateStoreSettingsPayload } from "@/types/store-settings"

export type StoreSaveStep = "info" | "logo-upload" | "logo-delete"

export type StoreSaveResult =
  | { ok: true; completedSteps: StoreSaveStep[]; settings: StoreSettings | null }
  | { ok: false; failedStep: StoreSaveStep; error: unknown; completedSteps: StoreSaveStep[]; settings: StoreSettings | null }

interface SaveStoreSettingsInput {
  /** Null when the text fields did not change. */
  info: UpdateStoreSettingsPayload | null
  logo: ImageDraft
}

/**
 * Applies the pending changes with the existing endpoints, one request at a time:
 * PUT /settings/store, then POST or DELETE /settings/store/logo.
 *
 * The backend has no single atomic endpoint, so this stops at the first failure and
 * reports exactly which steps were saved. `settings` is the latest server state seen.
 */
export async function saveStoreSettings({ info, logo }: SaveStoreSettingsInput): Promise<StoreSaveResult> {
  const steps: Array<{ step: StoreSaveStep; run: () => Promise<StoreSettings> }> = []

  if (info) {
    steps.push({ step: "info", run: () => storeSettingsService.updateStoreSettings(info) })
  }

  if (logo.kind === "replace") {
    steps.push({ step: "logo-upload", run: () => storeSettingsService.uploadStoreLogo(logo.file) })
  } else if (logo.kind === "remove") {
    steps.push({ step: "logo-delete", run: () => storeSettingsService.deleteStoreLogo() })
  }

  const completedSteps: StoreSaveStep[] = []
  let settings: StoreSettings | null = null

  for (const { step, run } of steps) {
    try {
      settings = await run()
      completedSteps.push(step)
    } catch (error) {
      return { ok: false, failedStep: step, error, completedSteps, settings }
    }
  }

  return { ok: true, completedSteps, settings }
}

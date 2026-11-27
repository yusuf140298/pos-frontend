import { useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Tabs, TabsContent } from "@/components/ui/tabs"
import { PaymentSettings } from "@/features/settings/components/payment-settings"
import { SettingsNavigation } from "@/features/settings/components/settings-navigation"
import { StoreSettingsSection } from "@/features/settings/components/store-settings-section"
import {
  DEFAULT_SETTINGS_SECTION,
  isSettingsSection,
  type SettingsSection,
} from "@/features/settings/config/settings-sections"
import { useElementMinWidth } from "@/hooks/use-element-min-width"

/** Matches the `@4xl/settings` container query (56rem) that switches to the side navigation. */
const SIDE_NAVIGATION_MIN_WIDTH = 896

/**
 * Settings with two sections. The active tab lives in the URL (?tab=payment) so it can be
 * linked and survives a refresh. Both panels stay mounted (only hidden), so switching tabs
 * never loses unsaved form changes.
 *
 * Layout uses container queries on the settings area rather than viewport breakpoints,
 * because the space left next to the app sidebar varies (collapsed, expanded, mobile).
 */
export default function SettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [isStoreDirty, setIsStoreDirty] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const hasSideNavigation = useElementMinWidth(containerRef, SIDE_NAVIGATION_MIN_WIDTH)

  const tabParameter = searchParams.get("tab")
  const activeSection: SettingsSection = isSettingsSection(tabParameter) ? tabParameter : DEFAULT_SETTINGS_SECTION

  const changeSection = (value: string) => {
    if (!isSettingsSection(value)) {
      return
    }

    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current)

        if (value === DEFAULT_SETTINGS_SECTION) {
          next.delete("tab")
        } else {
          next.set("tab", value)
        }

        return next
      },
      { replace: true },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="System" title="Pengaturan" description="Kelola informasi toko dan integrasi pembayaran." />

      <div ref={containerRef} className="@container/settings min-w-0">
        <Tabs
          value={activeSection}
          onValueChange={changeSection}
          // Arrow keys follow the visual direction of the navigation.
          orientation={hasSideNavigation ? "vertical" : "horizontal"}
          className="grid grid-cols-1 gap-6 @4xl/settings:grid-cols-[220px_minmax(0,1fr)] @4xl/settings:items-start"
        >
          <div className="min-w-0 @4xl/settings:sticky @4xl/settings:top-24">
            <SettingsNavigation dirtySections={isStoreDirty ? ["store"] : []} />
          </div>

          <div className="min-w-0">
            <TabsContent value="store" forceMount className="min-w-0 data-[state=inactive]:hidden">
              <StoreSettingsSection onDirtyChange={setIsStoreDirty} />
            </TabsContent>
            <TabsContent value="payment" forceMount className="min-w-0 data-[state=inactive]:hidden">
              <PaymentSettings />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  )
}

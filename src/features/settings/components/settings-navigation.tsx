import { TabsList, TabsTrigger } from "@/components/ui/tabs"
import { settingsSections, type SettingsSection } from "@/features/settings/config/settings-sections"
import { cn } from "@/lib/utils"

interface SettingsNavigationProps {
  /** Sections with unsaved changes get a dot indicator. */
  dirtySections?: SettingsSection[]
}

/**
 * Tab list for the settings page: horizontal segmented control while the settings area is
 * narrow, vertical side navigation once it is at least 56rem wide (@4xl/settings container). Must be rendered inside <Tabs>.
 */
export function SettingsNavigation({ dirtySections = [] }: SettingsNavigationProps) {
  return (
    <TabsList
      aria-label="Bagian pengaturan"
      className="grid h-auto w-full grid-cols-2 group-data-horizontal/tabs:h-auto gap-1 rounded-2xl border border-border bg-card p-1.5 @4xl/settings:flex @4xl/settings:flex-col @4xl/settings:items-stretch @4xl/settings:gap-1 @4xl/settings:p-2"
    >
      {settingsSections.map(({ id, label, description, icon: Icon }) => (
        <TabsTrigger
          key={id}
          value={id}
          className={cn(
            "group/setting h-auto justify-center gap-2.5 rounded-xl border-0 px-3 py-2.5 text-sm font-medium text-stone-600 shadow-none after:hidden @4xl/settings:justify-start @4xl/settings:px-3 @4xl/settings:py-3",
            "hover:bg-stone-100 hover:text-foreground data-active:bg-brand-light data-active:text-brand-dark data-active:shadow-none",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
          )}
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-stone-500 transition-colors group-data-active/setting:bg-brand group-data-active/setting:text-white">
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-col text-left">
            <span className="flex items-center gap-1.5 truncate">
              {label}
              {dirtySections.includes(id) && (
                <span className="size-1.5 rounded-full bg-brand" aria-label="(belum disimpan)" />
              )}
            </span>
            <span className="hidden truncate text-xs font-normal text-muted-foreground @4xl/settings:block">{description}</span>
          </span>
        </TabsTrigger>
      ))}
    </TabsList>
  )
}

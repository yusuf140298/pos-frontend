import { CreditCard, Store, type LucideIcon } from "lucide-react"

export type SettingsSection = "store" | "payment"

export const DEFAULT_SETTINGS_SECTION: SettingsSection = "store"

/** Sections of the settings page, in display order. Add new tabs here. */
export const settingsSections: Array<{ id: SettingsSection; label: string; description: string; icon: LucideIcon }> = [
  { id: "store", label: "Informasi Toko", description: "Logo, nama, dan kontak", icon: Store },
  { id: "payment", label: "Pembayaran", description: "Provider dan QRIS", icon: CreditCard },
]

export function isSettingsSection(value: string | null): value is SettingsSection {
  return settingsSections.some((section) => section.id === value)
}

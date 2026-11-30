import { Armchair, Layers, Wheat, type LucideIcon } from "lucide-react"

import type { InventoryType, ItemType } from "@/types/product"

/** Labels of App\Enums\InventoryType, as the API returns them in *_label. */
export const inventoryTypes: Record<InventoryType, { label: string; description: string; icon: LucideIcon; className: string }> = {
  RAW_MATERIAL: {
    label: "Bahan baku",
    description: "Bahan dan barang habis pakai. Punya stok, harga modal rata-rata, dipakai di resep dan HPP.",
    icon: Wheat,
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
  INVENTORY_ASSET: {
    label: "Barang inventaris",
    description: "Peralatan, perabot, mesin. Dicatat per unit di register aset, tanpa stok dan tanpa HPP.",
    icon: Armchair,
    className: "bg-sky-50 text-sky-700 ring-sky-200",
  },
  GENERAL: {
    label: "Umum",
    description: "Kategori yang boleh dipakai bahan baku maupun barang inventaris.",
    icon: Layers,
    className: "bg-stone-100 text-stone-700 ring-stone-200",
  },
}

export const itemTypes: ItemType[] = ["RAW_MATERIAL", "INVENTORY_ASSET"]

/** Whether an item of `itemType` may use a category of `categoryType` (same type or GENERAL). */
export function acceptsCategory(itemType: ItemType, categoryType: InventoryType | undefined): boolean {
  return categoryType === undefined || categoryType === "GENERAL" || categoryType === itemType
}

export function isItemType(value: string | null): value is ItemType {
  return value === "RAW_MATERIAL" || value === "INVENTORY_ASSET"
}

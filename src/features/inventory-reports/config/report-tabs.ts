import { ArrowLeftRight, Boxes, LayoutDashboard, PackageCheck, PackageMinus, PackagePlus, Scale, type LucideIcon } from "lucide-react"

import type { StockStatus } from "@/types/inventory-report"

export type ReportTab = "summary" | "stock" | "valuation" | "stock-in" | "stock-out" | "adjustment" | "movements"

interface ReportTabDefinition {
  value: ReportTab
  label: string
  description: string
  icon: LucideIcon
}

export const reportTabs: ReportTabDefinition[] = [
  { value: "summary", label: "Ringkasan", description: "Nilai persediaan, jumlah barang, dan barang yang perlu diisi ulang.", icon: LayoutDashboard },
  { value: "stock", label: "Stok Barang", description: "Posisi stok dan nilai persediaan setiap bahan baku saat ini.", icon: Boxes },
  { value: "valuation", label: "Valuasi", description: "Nilai persediaan dengan harga modal rata-rata, dicocokkan dengan buku besar.", icon: Scale },
  { value: "stock-in", label: "Barang Masuk", description: "Rincian barang yang masuk per transaksi dalam suatu periode.", icon: PackagePlus },
  { value: "stock-out", label: "Barang Keluar", description: "Rincian barang yang keluar beserta tujuannya.", icon: PackageMinus },
  { value: "adjustment", label: "Penyesuaian", description: "Selisih antara stok sistem dan hasil hitung fisik.", icon: PackageCheck },
  { value: "movements", label: "Pergerakan", description: "Seluruh mutasi stok: masuk, keluar, dan penyesuaian.", icon: ArrowLeftRight },
]

export function isReportTab(value: string | null): value is ReportTab {
  return reportTabs.some((tab) => tab.value === value)
}

interface StockStatusDefinition {
  value: StockStatus
  label: string
  badgeClassName: string
  dotClassName: string
}

/** Display metadata for App\Enums\StockStatus. */
export const stockStatuses: StockStatusDefinition[] = [
  { value: "OUT_OF_STOCK", label: "Habis", badgeClassName: "bg-red-50 text-red-700 ring-red-200", dotClassName: "bg-red-500" },
  { value: "LOW_STOCK", label: "Menipis", badgeClassName: "bg-amber-50 text-amber-800 ring-amber-200", dotClassName: "bg-amber-500" },
  { value: "IN_STOCK", label: "Tersedia", badgeClassName: "bg-emerald-50 text-emerald-700 ring-emerald-200", dotClassName: "bg-emerald-500" },
]

export function stockStatusDefinition(status: StockStatus): StockStatusDefinition {
  return stockStatuses.find((definition) => definition.value === status) ?? stockStatuses[2]
}

export function isStockStatus(value: string | null): value is StockStatus {
  return stockStatuses.some((definition) => definition.value === value)
}

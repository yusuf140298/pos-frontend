import {
  Sofa,
  ArrowUpRight,
  Armchair,
  BellRing,
  BookOpenCheck,
  PieChart,
  Scale,
  Soup,
  BadgePercent,
  BookOpen,
  FileBarChart,
  FolderTree,
  ListTree,
  Receipt,
  Calculator,
  ChartPie,
  BriefcaseBusiness,
  ChartColumn,
  IdCard,
  LayoutDashboard,
  Landmark,
  LayoutGrid,
  LayoutList,
  ListPlus,
  Package,
  PackageMinus,
  PackageCheck,
  ScrollText,
  PackagePlus,
  Ruler,
  Settings,
  ShieldCheck,
  Tags,
  UserCog,
  UtensilsCrossed,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react"

/** The ingredient alerts page shows any section the user may see ("a|b" = any of them). */
export const ALERT_PERMISSIONS = "inventory_reports.view|financial_ingredient_cost.view|financial_menu_cost.view|products.view"

/** A page in the menu. */
export interface NavigationLink {
  title: string
  href: string
  icon: LucideIcon
  /**
   * Spatie permission (from config/rbac.php on the backend) needed to see this item; "a|b"
   * means any of them. Omit for items every signed-in user may open.
   */
  permission?: string
}

/** A collapsible parent grouping related pages. Shown only when at least one child is visible. */
export interface NavigationParent {
  title: string
  icon: LucideIcon
  children: NavigationLink[]
}

export type NavigationItem = NavigationLink | NavigationParent

export function isNavigationParent(item: NavigationItem): item is NavigationParent {
  return "children" in item
}

/** Every page link of the groups, children included. */
export function navigationLinks(groups: NavigationGroup[]): NavigationLink[] {
  return groups.flatMap((group) => group.items.flatMap((item) => (isNavigationParent(item) ? item.children : [item])))
}

export interface NavigationGroup {
  label: string
  items: NavigationItem[]
}

/**
 * Central sidebar menu. Add new modules here; the sidebar, mobile sheet and
 * permission filtering pick them up automatically.
 */
export const navigationGroups: NavigationGroup[] = [
  {
    label: "Menu Utama",
    items: [{ title: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Master Data",
    items: [
      {
        title: "Manajemen User",
        icon: UsersRound,
        children: [
          { title: "Manajemen Karyawan", href: "/employees", icon: Users, permission: "employee.view" },
          { title: "Manajemen Akun", href: "/users", icon: UserCog, permission: "user.view" },
          { title: "Role & Permission", href: "/roles", icon: ShieldCheck, permission: "role.view" },
          { title: "Manajemen Jabatan", href: "/job-titles", icon: IdCard, permission: "job_title.view" },
          { title: "Manajemen Posisi", href: "/positions", icon: BriefcaseBusiness, permission: "position.view" },
        ],
      },
      { title: "Manajemen Meja", href: "/tables", icon: Armchair, permission: "tables.view" },
      { title: "Area Meja", href: "/table-areas", icon: LayoutGrid, permission: "table_areas.view" },
    ],
  },
  {
    label: "Master Menu",
    items: [
      { title: "Data Menu", href: "/menus", icon: UtensilsCrossed, permission: "menus.view" },
      { title: "Kategori Menu", href: "/menu-categories", icon: LayoutList, permission: "menu_categories.view" },
      { title: "Tambahan & Pendukung", href: "/menu-option-groups", icon: ListPlus, permission: "menu_option_groups.view" },
    ],
  },
  {
    label: "Resep & HPP",
    items: [
      { title: "Resep Menu", href: "/recipes", icon: BookOpenCheck, permission: "inventory_recipes.view" },
      { title: "HPP Menu", href: "/menu-costs", icon: Scale, permission: "financial_menu_cost.view" },
      { title: "Simulasi HPP", href: "/recipes/simulator", icon: Calculator, permission: "inventory_recipes.calculate" },
    ],
  },
  {
    label: "Keuangan",
    items: [
      { title: "Ringkasan Keuangan", href: "/finance", icon: Landmark, permission: "financial_dashboard.view" },
      { title: "Pengeluaran", href: "/finance/expenses", icon: Receipt, permission: "financial_expenses.view" },
      { title: "Kategori Pengeluaran", href: "/finance/expense-categories", icon: FolderTree, permission: "financial_expenses.view" },
      { title: "Jurnal", href: "/finance/journals", icon: BookOpen, permission: "financial_journals.view" },
      { title: "Laporan Keuangan", href: "/finance/reports", icon: FileBarChart, permission: "financial_reports.view" },
      { title: "Profitabilitas Menu", href: "/menu-profitability", icon: PieChart, permission: "financial_menu_profitability.view" },
      { title: "Bagan Akun", href: "/finance/accounts", icon: ListTree, permission: "financial_accounts.view" },
    ],
  },
  {
    label: "Promosi",
    items: [
      { title: "Daftar Promosi", href: "/promotions", icon: BadgePercent, permission: "promotion.view" },
      { title: "Simulasi Promo", href: "/promotions/simulator", icon: Calculator, permission: "promotion.view" },
      { title: "Laporan Promosi", href: "/promotions/reports", icon: ChartPie, permission: "promotion.report" },
    ],
  },
  {
    label: "Master Inventory",
    items: [
      { title: "Data Inventory", href: "/products", icon: Package, permission: "products.view" },
      { title: "Kategori Inventory", href: "/categories", icon: Tags, permission: "categories.view" },
      { title: "Satuan Barang", href: "/units", icon: Ruler, permission: "units.view" },
    ],
  },
  {
    label: "Inventori",
    items: [
      { title: "Barang Masuk", href: "/stock-ins", icon: PackagePlus, permission: "stock_ins.view" },
      { title: "Barang Keluar", href: "/stock-outs", icon: PackageMinus, permission: "stock_outs.view" },
      { title: "Penyesuaian Stok", href: "/stock-adjustments", icon: PackageCheck, permission: "stock_adjustments.view" },
      { title: "Kartu Stok", href: "/stock-card", icon: ScrollText, permission: "stock_card.view" },
      { title: "Laporan Inventori", href: "/inventory-reports", icon: ChartColumn, permission: "inventory_reports.view" },
      { title: "Aset Inventaris", href: "/inventory-assets", icon: Sofa, permission: "inventory_assets.view" },
      { title: "Konsumsi Bahan", href: "/ingredient-consumption", icon: Soup, permission: "inventory_consumption.view" },
      { title: "Analisis Harga Bahan", href: "/ingredient-costs", icon: ArrowUpRight, permission: "financial_ingredient_cost.view" },
      { title: "Peringatan Bahan", href: "/inventory-alerts", icon: BellRing, permission: ALERT_PERMISSIONS },
    ],
  },
  {
    label: "System",
    items: [{ title: "Pengaturan", href: "/settings", icon: Settings, permission: "settings.view" }],
  },
]

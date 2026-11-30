/**
 * Indonesian labels for the permission catalog in config/rbac.php ("<module>.<action>").
 * Unknown modules or actions (e.g. custom permissions added later) fall back to their raw name.
 */
const moduleLabels: Record<string, string> = {
  employee: "Karyawan",
  user: "User",
  role: "Role",
  permission: "Permission",
  position: "Posisi",
  job_title: "Jabatan",
  products: "Barang",
  categories: "Kategori",
  units: "Satuan",
  stock_ins: "Barang Masuk",
  stock_outs: "Barang Keluar",
  stock_adjustments: "Penyesuaian Stok",
  stock_card: "Kartu Stok",
  inventory_reports: "Laporan Inventori",
  inventory_assets: "Aset Inventaris",
  table_areas: "Area Meja",
  tables: "Meja",
  menu_categories: "Kategori Menu",
  menus: "Menu",
  menu_option_groups: "Grup Tambahan & Pendukung",
  menu_options: "Pilihan Tambahan & Pendukung",
  promotion: "Promosi",
  financial_dashboard: "Dashboard Keuangan",
  financial_expenses: "Pengeluaran",
  financial_accounts: "Bagan Akun",
  financial_journals: "Jurnal",
  financial_reports: "Laporan Keuangan",
  financial_history: "Riwayat Keuangan",
  financial_analytics: "Analitik Keuangan",
  inventory_recipes: "Resep Menu (BOM)",
  inventory_consumption: "Konsumsi Bahan",
  financial_menu_profitability: "Profitabilitas Menu",
  financial_menu_cost: "HPP Menu",
  financial_food_cost: "Food Cost",
  financial_ingredient_cost: "Analisis Harga Bahan",
  financial_menu_analytics: "Analitik Menu",
  pos: "Kasir (POS)",
  transaction: "Transaksi",
  settings: "Pengaturan",
}

const actionLabels: Record<string, string> = {
  view: "Lihat",
  create: "Tambah",
  update: "Ubah",
  delete: "Hapus",
  assign_role: "Atur role",
  print: "Cetak",
  export: "Ekspor",
  manage_option_groups: "Atur tambahan & pendukung",
  /** promotion.manage (activate / deactivate) and financial_accounts.manage. */
  manage: "Kelola",
  report: "Laporan",
  post: "Posting",
  reverse: "Balik (reversal)",
  activate: "Aktifkan / nonaktifkan",
  calculate: "Simulasi",
  view_cost: "Lihat biaya",
  dispose: "Hapuskan (dispose)",
}

/** Display order of actions inside a module. */
const actionOrder = ["view", "create", "update", "delete", "assign_role", "print", "export", "manage_option_groups", "manage", "report", "post", "reverse", "activate", "calculate", "view_cost", "dispose"]

export interface PermissionGroup {
  module: string
  label: string
  actions: Array<{ name: string; label: string }>
}

/** Groups permission names by module, in catalog order, with Indonesian labels. */
export function groupPermissions(permissions: string[]): PermissionGroup[] {
  const groups = new Map<string, PermissionGroup>()

  for (const permission of permissions) {
    const separatorIndex = permission.lastIndexOf(".")
    const module = separatorIndex > 0 ? permission.slice(0, separatorIndex) : permission
    const action = separatorIndex > 0 ? permission.slice(separatorIndex + 1) : permission

    const group = groups.get(module) ?? { module, label: moduleLabels[module] ?? module, actions: [] }
    group.actions.push({ name: permission, label: actionLabels[action] ?? action })
    groups.set(module, group)
  }

  const moduleOrder = Object.keys(moduleLabels)
  const rank = (list: string[], value: string) => (list.includes(value) ? list.indexOf(value) : list.length)

  return [...groups.values()]
    .map((group) => ({
      ...group,
      actions: group.actions.sort(
        (a, b) => rank(actionOrder, a.name.split(".").pop() ?? "") - rank(actionOrder, b.name.split(".").pop() ?? ""),
      ),
    }))
    .sort((a, b) => rank(moduleOrder, a.module) - rank(moduleOrder, b.module) || a.label.localeCompare(b.label, "id"))
}

/** "products.create" → { module: "Barang", action: "Tambah" }; unknown parts stay as written. */
export function permissionLabel(name: string): { module: string; action: string } {
  const separatorIndex = name.lastIndexOf(".")
  const module = separatorIndex > 0 ? name.slice(0, separatorIndex) : name
  const action = separatorIndex > 0 ? name.slice(separatorIndex + 1) : ""

  return { module: moduleLabels[module] ?? module, action: actionLabels[action] ?? action }
}

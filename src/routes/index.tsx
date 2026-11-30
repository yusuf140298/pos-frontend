import type { ComponentType } from "react"
import { createBrowserRouter, Navigate, type RouteObject } from "react-router-dom"

import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"
import { ALERT_PERMISSIONS } from "@/config/navigation"
import { GuestRoute } from "@/routes/guest-route"
import { ProtectedRoute } from "@/routes/protected-route"
import { RouteErrorBoundary, RouteHydrateFallback } from "@/routes/route-fallbacks"
import type { RouteHandle } from "@/types/route"

type PageModule = { default: ComponentType }

/** Lazy-loads a page module whose default export is the page component. */
function lazyPage(load: () => Promise<PageModule>): RouteObject["lazy"] {
  return async () => ({ Component: (await load()).default })
}

/** Authenticated pages rendered inside <AdminLayout>. Keep in sync with config/navigation.ts. */
const adminRoutes: RouteObject[] = [
  {
    path: "/dashboard",
    handle: { title: "Dashboard" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/dashboard/pages/dashboard-page")),
  },
  {
    path: "/employees",
    handle: { title: "Manajemen Karyawan", section: "Master Data", permission: "employee.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/employees/pages/employees-page")),
  },
  {
    path: "/employees/create",
    handle: {
      title: "Tambah Karyawan",
      section: "Master Data",
      parent: { title: "Manajemen Karyawan", href: "/employees" },
      permission: "employee.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/employees/pages/employee-create-page")),
  },
  {
    path: "/employees/:employeeId/edit",
    handle: {
      title: "Edit Karyawan",
      section: "Master Data",
      parent: { title: "Manajemen Karyawan", href: "/employees" },
      permission: "employee.update",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/employees/pages/employee-edit-page")),
  },
  {
    path: "/users",
    handle: { title: "Manajemen Akun", section: "Master Data", permission: "user.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/users/pages/users-page")),
  },
  {
    path: "/roles",
    handle: { title: "Role & Permission", section: "Master Data", permission: "role.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/roles/pages/roles-page")),
  },
  {
    path: "/permissions",
    handle: {
      title: "Daftar Permission",
      section: "Master Data",
      parent: { title: "Role & Permission", href: "/roles" },
      permission: "permission.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/permissions/pages/permissions-page")),
  },
  {
    path: "/positions",
    handle: { title: "Manajemen Posisi", section: "Master Data", permission: "position.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/positions/pages/positions-page")),
  },
  {
    path: "/job-titles",
    handle: { title: "Manajemen Jabatan", section: "Master Data", permission: "job_title.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/job-titles/pages/job-titles-page")),
  },
  {
    path: "/products",
    handle: { title: "Data Inventory", section: "Master Inventory", permission: "products.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/products/pages/products-page")),
  },
  {
    path: "/products/create",
    handle: {
      title: "Tambah Barang",
      section: "Master Inventory",
      parent: { title: "Data Inventory", href: "/products" },
      permission: "products.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/products/pages/product-create-page")),
  },
  {
    path: "/products/:productId/edit",
    handle: {
      title: "Edit Barang",
      section: "Master Inventory",
      parent: { title: "Data Inventory", href: "/products" },
      permission: "products.update",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/products/pages/product-edit-page")),
  },
  {
    path: "/tables",
    handle: { title: "Manajemen Meja", section: "Master Data", permission: "tables.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/tables/pages/dining-tables-page")),
  },
  {
    path: "/table-areas",
    handle: { title: "Area Meja", section: "Master Data", permission: "table_areas.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/table-areas/pages/table-areas-page")),
  },
  {
    path: "/menus",
    handle: { title: "Data Menu", section: "Master Menu", permission: "menus.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/menus-page")),
  },
  {
    path: "/menus/create",
    handle: {
      title: "Tambah Menu",
      section: "Master Menu",
      parent: { title: "Data Menu", href: "/menus" },
      permission: "menus.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/menu-create-page")),
  },
  {
    path: "/menus/:menuId/edit",
    handle: {
      title: "Edit Menu",
      section: "Master Menu",
      parent: { title: "Data Menu", href: "/menus" },
      permission: "menus.update",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/menu-edit-page")),
  },
  {
    path: "/menu-categories",
    handle: { title: "Kategori Menu", section: "Master Menu", permission: "menu_categories.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/menu-categories-page")),
  },
  {
    path: "/menu-option-groups",
    handle: { title: "Tambahan & Pendukung", section: "Master Menu", permission: "menu_option_groups.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/option-groups-page")),
  },
  {
    path: "/menu-option-groups/:groupId",
    handle: {
      title: "Detail Grup",
      section: "Master Menu",
      parent: { title: "Tambahan & Pendukung", href: "/menu-option-groups" },
      permission: "menu_option_groups.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menus/pages/option-group-detail-page")),
  },
  {
    path: "/finance",
    handle: { title: "Ringkasan Keuangan", section: "Keuangan", permission: "financial_dashboard.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/finance-page")),
  },
  {
    path: "/finance/expenses",
    handle: { title: "Pengeluaran", section: "Keuangan", permission: "financial_expenses.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/expenses-page")),
  },
  {
    path: "/finance/expense-categories",
    handle: { title: "Kategori Pengeluaran", section: "Keuangan", permission: "financial_expenses.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/expense-categories-page")),
  },
  {
    path: "/finance/journals",
    handle: { title: "Jurnal", section: "Keuangan", permission: "financial_journals.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/journals-page")),
  },
  {
    path: "/finance/reports",
    handle: { title: "Laporan Keuangan", section: "Keuangan", permission: "financial_reports.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/finance-reports-page")),
  },
  {
    path: "/finance/accounts",
    handle: { title: "Bagan Akun", section: "Keuangan", permission: "financial_accounts.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/finance/pages/accounts-page")),
  },
  {
    path: "/recipes",
    handle: { title: "Resep Menu", section: "Resep & HPP", permission: "inventory_recipes.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/recipes/pages/recipes-page")),
  },
  {
    path: "/recipes/create",
    handle: { title: "Tambah Resep", section: "Resep & HPP", parent: { title: "Resep Menu", href: "/recipes" }, permission: "inventory_recipes.create" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/recipes/pages/recipe-create-page")),
  },
  {
    path: "/recipes/simulator",
    handle: { title: "Simulasi HPP", section: "Resep & HPP", permission: "inventory_recipes.calculate" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/recipes/pages/recipe-simulator-page")),
  },
  {
    path: "/recipes/:recipeId",
    handle: { title: "Detail Resep", section: "Resep & HPP", parent: { title: "Resep Menu", href: "/recipes" }, permission: "inventory_recipes.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/recipes/pages/recipe-detail-page")),
  },
  {
    path: "/recipes/:recipeId/edit",
    handle: { title: "Edit Resep", section: "Resep & HPP", parent: { title: "Resep Menu", href: "/recipes" }, permission: "inventory_recipes.update" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/recipes/pages/recipe-edit-page")),
  },
  {
    path: "/menu-costs",
    handle: { title: "HPP Menu", section: "Resep & HPP", permission: "financial_menu_cost.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menu-costing/pages/menu-costs-page")),
  },
  {
    path: "/menu-profitability",
    handle: { title: "Profitabilitas Menu", section: "Keuangan", permission: "financial_menu_profitability.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menu-costing/pages/menu-profitability-page")),
  },
  {
    path: "/inventory-assets",
    handle: { title: "Aset Inventaris", section: "Inventori", permission: "inventory_assets.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/inventory-assets/pages/assets-page")),
  },
  {
    path: "/inventory-assets/create",
    handle: { title: "Daftarkan Aset", section: "Inventori", parent: { title: "Aset Inventaris", href: "/inventory-assets" }, permission: "inventory_assets.create" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/inventory-assets/pages/asset-create-page")),
  },
  {
    path: "/inventory-assets/:assetId",
    handle: { title: "Detail Aset", section: "Inventori", parent: { title: "Aset Inventaris", href: "/inventory-assets" }, permission: "inventory_assets.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/inventory-assets/pages/asset-detail-page")),
  },
  {
    path: "/inventory-assets/:assetId/edit",
    handle: { title: "Edit Aset", section: "Inventori", parent: { title: "Aset Inventaris", href: "/inventory-assets" }, permission: "inventory_assets.update" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/inventory-assets/pages/asset-edit-page")),
  },
  {
    path: "/ingredient-consumption",
    handle: { title: "Konsumsi Bahan", section: "Inventori", permission: "inventory_consumption.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menu-costing/pages/ingredient-consumption-page")),
  },
  {
    path: "/ingredient-costs",
    handle: { title: "Analisis Harga Bahan", section: "Inventori", permission: "financial_ingredient_cost.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menu-costing/pages/ingredient-costs-page")),
  },
  {
    path: "/inventory-alerts",
    handle: { title: "Peringatan Bahan", section: "Inventori", permission: ALERT_PERMISSIONS } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/menu-costing/pages/inventory-alerts-page")),
  },
  {
    path: "/promotions",
    handle: { title: "Daftar Promosi", section: "Promosi", permission: "promotion.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotions-page")),
  },
  {
    path: "/promotions/create",
    handle: {
      title: "Buat Promosi",
      section: "Promosi",
      parent: { title: "Daftar Promosi", href: "/promotions" },
      permission: "promotion.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotion-create-page")),
  },
  {
    path: "/promotions/simulator",
    handle: { title: "Simulasi Promo", section: "Promosi", permission: "promotion.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotion-simulator-page")),
  },
  {
    path: "/promotions/reports",
    handle: { title: "Laporan Promosi", section: "Promosi", permission: "promotion.report" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotion-reports-page")),
  },
  {
    path: "/promotions/:promotionId",
    handle: {
      title: "Detail Promosi",
      section: "Promosi",
      parent: { title: "Daftar Promosi", href: "/promotions" },
      permission: "promotion.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotion-detail-page")),
  },
  {
    path: "/promotions/:promotionId/edit",
    handle: {
      title: "Edit Promosi",
      section: "Promosi",
      parent: { title: "Daftar Promosi", href: "/promotions" },
      permission: "promotion.update",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/promotions/pages/promotion-edit-page")),
  },
  {
    path: "/categories",
    handle: { title: "Kategori Inventory", section: "Master Inventory", permission: "categories.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/categories/pages/categories-page")),
  },
  {
    path: "/units",
    handle: { title: "Satuan Barang", section: "Master Inventory", permission: "units.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/units/pages/units-page")),
  },
  {
    path: "/stock-ins",
    handle: { title: "Barang Masuk", section: "Inventori", permission: "stock_ins.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-ins/pages/stock-ins-page")),
  },
  {
    path: "/stock-ins/create",
    handle: {
      title: "Catat Barang Masuk",
      section: "Inventori",
      parent: { title: "Barang Masuk", href: "/stock-ins" },
      permission: "stock_ins.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-ins/pages/stock-in-create-page")),
  },
  {
    path: "/stock-ins/:stockInId",
    handle: {
      title: "Detail Barang Masuk",
      section: "Inventori",
      parent: { title: "Barang Masuk", href: "/stock-ins" },
      permission: "stock_ins.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-ins/pages/stock-in-detail-page")),
  },
  {
    path: "/stock-outs",
    handle: { title: "Barang Keluar", section: "Inventori", permission: "stock_outs.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-outs/pages/stock-outs-page")),
  },
  {
    path: "/stock-outs/create",
    handle: {
      title: "Catat Barang Keluar",
      section: "Inventori",
      parent: { title: "Barang Keluar", href: "/stock-outs" },
      permission: "stock_outs.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-outs/pages/stock-out-create-page")),
  },
  {
    path: "/stock-outs/:stockOutId",
    handle: {
      title: "Detail Barang Keluar",
      section: "Inventori",
      parent: { title: "Barang Keluar", href: "/stock-outs" },
      permission: "stock_outs.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-outs/pages/stock-out-detail-page")),
  },
  {
    path: "/stock-adjustments",
    handle: { title: "Penyesuaian Stok", section: "Inventori", permission: "stock_adjustments.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-adjustments/pages/stock-adjustments-page")),
  },
  {
    path: "/stock-adjustments/create",
    handle: {
      title: "Catat Penyesuaian Stok",
      section: "Inventori",
      parent: { title: "Penyesuaian Stok", href: "/stock-adjustments" },
      permission: "stock_adjustments.create",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-adjustments/pages/stock-adjustment-create-page")),
  },
  {
    path: "/stock-adjustments/:stockAdjustmentId",
    handle: {
      title: "Detail Penyesuaian Stok",
      section: "Inventori",
      parent: { title: "Penyesuaian Stok", href: "/stock-adjustments" },
      permission: "stock_adjustments.view",
    } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-adjustments/pages/stock-adjustment-detail-page")),
  },
  {
    path: "/stock-card",
    handle: { title: "Kartu Stok", section: "Inventori", permission: "stock_card.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/stock-card/pages/stock-card-page")),
  },
  {
    path: "/inventory-reports",
    handle: { title: "Laporan Inventori", section: "Inventori", permission: "inventory_reports.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/inventory-reports/pages/inventory-reports-page")),
  },
  {
    path: "/profile",
    handle: { title: "Profil Saya" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/profile/pages/profile-page")),
  },
  {
    path: "/settings",
    handle: { title: "Pengaturan", section: "System", permission: "settings.view" } satisfies RouteHandle,
    lazy: lazyPage(() => import("@/features/settings/pages/settings-page")),
  },
]

export const router = createBrowserRouter([
  {
    HydrateFallback: RouteHydrateFallback,
    ErrorBoundary: RouteErrorBoundary,
    children: [
      { path: "/", element: <Navigate to={DEFAULT_AUTHENTICATED_PATH} replace /> },
      {
        element: <GuestRoute />,
        children: [{ path: "/login", lazy: lazyPage(() => import("@/features/auth/pages/login-page")) }],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            lazy: async () => ({ Component: (await import("@/layouts/admin-layout")).AdminLayout }),
            children: adminRoutes,
          },
          // Cashier screen: full screen, outside the admin layout (opened in its own tab).
          { path: "/pos", lazy: lazyPage(() => import("@/features/pos/pages/pos-page")) },
        ],
      },
      { path: "*", lazy: lazyPage(() => import("@/pages/not-found-page")) },
    ],
  },
])

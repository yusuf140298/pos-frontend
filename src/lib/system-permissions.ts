/**
 * Mirror of config('rbac.permissions') on the backend. These permissions are required by the
 * API routes, so the backend refuses to rename or delete them (409). Keep this list in sync;
 * if it drifts, the API still refuses and the page shows the server's message.
 */
const SYSTEM_PERMISSIONS: Record<string, readonly string[]> = {
  employee: ["view", "create", "update", "delete"],
  user: ["view", "create", "update", "delete", "assign_role"],
  role: ["view", "create", "update", "delete"],
  permission: ["view", "create", "update", "delete"],
  position: ["view", "create", "update", "delete"],
  job_title: ["view", "create", "update", "delete"],
  transaction: ["view", "create", "print"],
  settings: ["view", "update"],
  units: ["view", "create", "update", "delete"],
  categories: ["view", "create", "update", "delete"],
  products: ["view", "create", "update", "delete"],
  stock_ins: ["view", "create"],
  stock_outs: ["view", "create"],
  stock_adjustments: ["view", "create"],
  stock_card: ["view"],
  inventory_reports: ["view", "export"],
  inventory_assets: ["view", "create", "update", "delete", "dispose"],
  table_areas: ["view", "create", "update", "delete"],
  tables: ["view", "create", "update", "delete"],
  menu_categories: ["view", "create", "update", "delete"],
  menus: ["view", "create", "update", "delete", "manage_option_groups"],
  menu_option_groups: ["view", "create", "update", "delete"],
  menu_options: ["view", "create", "update", "delete"],
  promotion: ["view", "create", "update", "delete", "manage", "report"],
  pos: ["view", "create", "checkout", "payment", "payment_confirm", "cancel", "refund", "report", "queue_view", "queue_manage", "kitchen_view", "kitchen_manage"],
  financial_dashboard: ["view"],
  financial_expenses: ["view", "create", "update", "delete", "post"],
  financial_accounts: ["view", "manage"],
  financial_journals: ["view", "create", "post", "reverse"],
  financial_reports: ["view"],
  financial_history: ["view"],
  financial_analytics: ["view"],
  inventory_recipes: ["view", "create", "update", "delete", "activate", "calculate", "view_cost"],
  inventory_consumption: ["view", "create", "manage"],
  financial_menu_profitability: ["view"],
  financial_menu_cost: ["view"],
  financial_food_cost: ["view"],
  financial_ingredient_cost: ["view"],
  financial_menu_analytics: ["view"],
}

const systemPermissionNames = new Set(
  Object.entries(SYSTEM_PERMISSIONS).flatMap(([module, actions]) => actions.map((action) => `${module}.${action}`)),
)

export function isSystemPermission(name: string): boolean {
  return systemPermissionNames.has(name)
}

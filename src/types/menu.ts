/** App\Enums\MenuType */
export type MenuType = "FOOD" | "BEVERAGE"

/** App\Enums\MenuOptionGroupType: ADD_ON = menu tambahan, CONDIMENT = menu pendukung. */
export type MenuOptionGroupType = "ADD_ON" | "CONDIMENT"

/** /v1/master/menu-categories (MenuCategoryResource). */
export interface MenuCategory {
  id: number
  name: string
  code: string
  description: string | null
  image_url: string | null
  is_active: boolean
  sort_order: number
  menus_count?: number
  created_at: string | null
  updated_at: string | null
}

export interface MenuCategoryPayload {
  name: string
  code: string
  description: string | null
  is_active: boolean
  sort_order: number
}

/** One add-on / condiment choice (MenuOptionResource). */
export interface MenuOption {
  id: number
  menu_option_group_id: number
  name: string
  code: string
  description: string | null
  additional_price: number
  is_active: boolean
  sort_order: number
  created_at: string | null
  updated_at: string | null
}

export interface MenuOptionPayload {
  name: string
  code: string
  description: string | null
  /** Decimal string, e.g. "3000" or "2500.50". */
  additional_price: string
  is_active: boolean
  sort_order: number
}

/** A group of add-ons or condiments with its selection rules (MenuOptionGroupResource). */
export interface MenuOptionGroup {
  id: number
  name: string
  code: string
  type: MenuOptionGroupType
  type_label: string
  description: string | null
  is_required: boolean
  /** Required groups have min_select ≥ 1; optional groups 0. */
  min_select: number
  /** Null means no group limit. */
  max_select: number | null
  is_active: boolean
  sort_order: number
  /** Position on a menu, when listed through a menu. */
  menu_sort_order?: number
  options_count?: number
  menus_count?: number
  options?: MenuOption[]
  created_at: string | null
  updated_at: string | null
}

export interface MenuOptionGroupPayload {
  name: string
  code: string
  type: MenuOptionGroupType
  description: string | null
  is_required: boolean
  min_select: number
  max_select: number | null
  is_active: boolean
  sort_order: number
}

/** A sales menu (MenuResource). Not an inventory product. */
export interface Menu {
  id: number
  code: string
  name: string
  description: string | null
  image_url: string | null
  menu_type: MenuType
  menu_type_label: string
  price: number
  is_active: boolean
  /** Can be ordered right now (e.g. false when sold out today). */
  is_available: boolean
  sort_order: number
  category?: { id: number; name: string; code: string; is_active: boolean }
  option_groups_count?: number
  /** Detail only, in the menu's order, each with its options. */
  option_groups?: MenuOptionGroup[]
  created_at: string | null
  updated_at: string | null
}

export interface MenuPayload {
  menu_category_id: number
  code: string
  name: string
  description: string | null
  menu_type: MenuType
  /** Decimal string. */
  price: string
  is_active: boolean
  is_available: boolean
  sort_order: number
}

/** Shared query of the simple menu lists (categories, option groups, options). */
export interface MenuListParams {
  search: string
  is_active: boolean | null
  sort_by: string
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

export interface MenuOptionGroupListParams extends MenuListParams {
  type: MenuOptionGroupType | null
}

/** GET /v1/master/menus query (IndexMenuRequest). */
export interface MenuIndexParams extends MenuListParams {
  menu_category_id: number | null
  menu_type: MenuType | null
  is_available: boolean | null
}

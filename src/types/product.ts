/**
 * App\Enums\InventoryType. RAW_MATERIAL items live in the stock ledger (stock, valuation,
 * recipes, HPP); INVENTORY_ASSET items (equipment, furniture) live in the asset register. A
 * GENERAL category may hold both kinds of item.
 */
export type InventoryType = "RAW_MATERIAL" | "INVENTORY_ASSET" | "GENERAL"

/** The type of an item (a product): never GENERAL. */
export type ItemType = Exclude<InventoryType, "GENERAL">

/** Category as returned by /v1/master/categories (App\Http\Resources\V1\Master\CategoryResource). */
export interface Category {
  id: number
  name: string
  /** Uppercase, letters / numbers / "-" / "_". */
  code: string
  inventory_type: InventoryType
  inventory_type_label: string
  description: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Unit as returned by /v1/master/units (App\Http\Resources\V1\Master\UnitResource). */
export interface Unit {
  id: number
  name: string
  abbreviation: string
  description: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** Query shared by the category and unit lists (IndexCategoryRequest / IndexUnitRequest). */
export interface ProductReferenceListParams {
  search: string
  is_active: boolean | null
  /** Categories only: the category's own type. */
  inventory_type?: InventoryType | null
  /** Categories only: categories an item of this type may use (that type plus GENERAL). */
  item_type?: ItemType | null
  sort_by: string
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** Product as returned by /v1/master/products (App\Http\Resources\V1\Master\ProductResource). */
export interface Product {
  id: number
  image_url: string | null
  code: string
  inventory_type: ItemType
  inventory_type_label: string
  name: string
  category?: Pick<Category, "id" | "name" | "code" | "inventory_type" | "is_active">
  /** Base unit: stock, costs and the ledger are in it. */
  unit?: Pick<Unit, "id" | "name" | "abbreviation" | "is_active">
  /** Default unit of stock-ins (raw materials); null = the base unit. */
  purchase_unit?: Pick<Unit, "id" | "name" | "abbreviation" | "is_active"> | null
  /** Default unit of recipe items (raw materials); null = the base unit. */
  usage_unit?: Pick<Unit, "id" | "name" | "abbreviation" | "is_active"> | null
  /** Master price (not a cost). */
  price: number
  /** Read-only: changed by stock documents only. */
  stock: number
  minimum_stock: number | null
  /** Raw material with a minimum stock and stock <= minimum_stock. */
  is_low_stock: boolean
  /** Moving weighted average per base unit; null until the first costed stock-in. */
  average_cost: number | null
  last_purchase_cost: number | null
  description: string | null
  notes: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** GET /v1/master/products query (IndexProductRequest). Empty values are omitted. */
export interface ProductListParams {
  search: string
  inventory_type?: ItemType | null
  /** Raw materials with stock <= minimum_stock. */
  low_stock?: boolean
  category_id: number | null
  unit_id: number | null
  is_active: boolean | null
  min_price: number | null
  max_price: number | null
  sort_by: string
  sort_direction: "asc" | "desc"
  page: number
  per_page: number
}

/** Create / update body (StoreProductRequest / UpdateProductRequest). */
export interface ProductPayload {
  code: string
  name: string
  inventory_type: ItemType
  category_id: number
  unit_id: number
  /** Raw materials only; must convert to unit_id. */
  purchase_unit_id: number | null
  usage_unit_id: number | null
  /** Decimal string with "." and at most two decimals, e.g. "15000" or "12500.50". */
  price: string
  /** Decimal string in the base unit, raw materials only. */
  minimum_stock: string | null
  description: string | null
  notes: string | null
  is_active: boolean
}

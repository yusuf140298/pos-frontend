/** Category as returned by /v1/master/categories (App\Http\Resources\V1\Master\CategoryResource). */
export interface Category {
  id: number
  name: string
  /** Uppercase, letters / numbers / "-" / "_". */
  code: string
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
  name: string
  category?: Pick<Category, "id" | "name" | "code" | "is_active">
  unit?: Pick<Unit, "id" | "name" | "abbreviation" | "is_active">
  price: number
  description: string | null
  is_active: boolean
  created_at: string | null
  updated_at: string | null
}

/** GET /v1/master/products query (IndexProductRequest). Empty values are omitted. */
export interface ProductListParams {
  search: string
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
  category_id: number
  unit_id: number
  /** Decimal string with "." and at most two decimals, e.g. "15000" or "12500.50". */
  price: string
  description: string | null
  is_active: boolean
}

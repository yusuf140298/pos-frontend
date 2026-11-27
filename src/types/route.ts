/**
 * Metadata attached to routes through React Router's `handle`.
 * Read by the breadcrumb, the document title and the permission check in AdminLayout.
 */
export interface RouteHandle {
  title: string
  /** Optional breadcrumb group, e.g. "Master Data". */
  section?: string
  /** Parent page linked in the breadcrumb, e.g. the list above a create / edit page. */
  parent?: { title: string; href: string }
  /** Spatie permission needed to view the page (UI only; the API still enforces access). */
  permission?: string
}

export function isRouteHandle(value: unknown): value is RouteHandle {
  return typeof value === "object" && value !== null && typeof (value as RouteHandle).title === "string"
}

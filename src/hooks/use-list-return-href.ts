import { useLocation } from "react-router-dom"

/**
 * URL of a list page including the filters it had when the user opened a create / edit
 * page (passed as `state.listSearch`), so "Batal" and saving return to the same view.
 */
export function useListReturnHref(listPath: string): string {
  const location = useLocation()
  const listSearch = (location.state as { listSearch?: unknown } | null)?.listSearch

  return typeof listSearch === "string" && listSearch.startsWith("?") ? `${listPath}${listSearch}` : listPath
}

import { useListReturnHref } from "@/hooks/use-list-return-href"

export const EMPLOYEES_PATH = "/employees"

/** The employee list with the filters it had before opening the create / edit page. */
export function useEmployeeListHref(): string {
  return useListReturnHref(EMPLOYEES_PATH)
}

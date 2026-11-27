import { useEffect, useRef, useState } from "react"
import { CircleAlert, Loader2, RefreshCw, Search, UserCheck, X } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { usePaginatedResource } from "@/hooks/use-paginated-resource"
import { cn } from "@/lib/utils"
import { employeeService } from "@/services/employee.service"
import type { Employee, EmployeeListParams } from "@/types/employee"

const SEARCH_DEBOUNCE_MS = 300
const RESULT_LIMIT = 8

function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  )
}

interface EmployeePickerProps {
  selected: Employee | null
  onSelect: (employee: Employee | null) => void
  disabled?: boolean
  /** Validation message for the field. */
  error?: string
  /** id for the search input, so a <label> can point at it. */
  inputId: string
}

/**
 * Finds the employee who will own the new account. Only active employees are listed, and
 * those who already have an account are shown but cannot be chosen.
 */
export function EmployeePicker({ selected, onSelect, disabled = false, error, inputId }: EmployeePickerProps) {
  const { can } = useAuth()

  if (!can("employee.view")) {
    return (
      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Akun Anda tidak dapat melihat data karyawan, sehingga tidak bisa memilih pemilik akun. Hubungi administrator.
      </p>
    )
  }

  if (selected) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-brand/40 bg-brand-light/50 p-3 animate-in fade-in-0 zoom-in-[0.98] duration-200">
        <EmployeeAvatar employee={selected} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{selected.full_name}</p>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono">{selected.nip}</span>
            {selected.position?.name && ` · ${selected.position.name}`}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={() => onSelect(null)}
          disabled={disabled}
          className="h-8 gap-1.5 rounded-lg px-2.5 text-muted-foreground hover:bg-card hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden="true" />
          Ganti
        </Button>
      </div>
    )
  }

  return <EmployeeSearch onSelect={onSelect} disabled={disabled} error={error} inputId={inputId} />
}

function EmployeeSearch({ onSelect, disabled, error, inputId }: Omit<EmployeePickerProps, "selected">) {
  const [query, setQuery] = useState("")
  const [search, setSearch] = useState("")
  const timeoutRef = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timeoutRef.current), [])

  const params: EmployeeListParams = {
    search,
    status: "active",
    position_id: null,
    job_title_id: null,
    sort_direction: "desc",
    page: 1,
    per_page: RESULT_LIMIT,
  }
  const { status, data, error: loadError, isFetching, reload } = usePaginatedResource(employeeService.list, params)

  const changeQuery = (value: string) => {
    setQuery(value)
    window.clearTimeout(timeoutRef.current)
    timeoutRef.current = window.setTimeout(() => setSearch(value.trim()), SEARCH_DEBOUNCE_MS)
  }

  const results = data?.items ?? []
  const total = data?.meta.total ?? 0

  return (
    <div className={cn("overflow-hidden rounded-xl border", error ? "border-destructive" : "border-border")}>
      <div className="relative border-b border-border bg-stone-50/70 p-2">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={inputId}
          type="search"
          value={query}
          onChange={(event) => changeQuery(event.target.value)}
          placeholder="Cari nama, NIP, atau email karyawan…"
          disabled={disabled}
          autoComplete="off"
          aria-invalid={Boolean(error)}
          className="h-9 rounded-lg bg-card pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
        />
        {isFetching && status === "success" && (
          <Loader2 aria-hidden="true" className="absolute top-1/2 right-5 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      <div className="max-h-72 overflow-y-auto p-1.5" aria-busy={isFetching}>
        {status === "loading" && (
          <p className="flex items-center justify-center gap-2 px-3 py-6 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Memuat karyawan…
          </p>
        )}

        {status === "error" && (
          <div role="alert" className="flex flex-col items-center gap-2 px-3 py-6 text-center text-sm text-red-700">
            <CircleAlert className="size-5" aria-hidden="true" />
            {loadError?.message ?? "Data karyawan gagal dimuat."}
            <Button type="button" variant="outline" onClick={reload} className="h-8 gap-1.5 rounded-lg px-3">
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Coba lagi
            </Button>
          </div>
        )}

        {status === "success" && results.length === 0 && (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {search === "" ? "Belum ada karyawan aktif." : `Tidak ada karyawan aktif yang cocok dengan “${search}”.`}
          </p>
        )}

        {status === "success" && results.length > 0 && (
          <ul aria-label="Hasil pencarian karyawan" className={cn("space-y-0.5 transition-opacity", isFetching && "opacity-60")}>
            {results.map((employee) => {
              const hasAccount = Boolean(employee.has_user_account)

              return (
                <li key={employee.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(employee)}
                    disabled={disabled || hasAccount}
                    className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors outline-none hover:bg-brand-light focus-visible:bg-brand-light focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                  >
                    <EmployeeAvatar employee={employee} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">{employee.full_name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className="font-mono">{employee.nip}</span>
                        {employee.position?.name && ` · ${employee.position.name}`}
                      </span>
                    </span>
                    {hasAccount && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-muted-foreground">
                        <UserCheck className="size-3.5" aria-hidden="true" />
                        Sudah punya akun
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      {status === "success" && total > results.length && (
        <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Menampilkan {results.length} dari {total} karyawan aktif. Ketik untuk mempersempit pencarian.
        </p>
      )}
    </div>
  )
}

function EmployeeAvatar({ employee, size = "md" }: { employee: Employee; size?: "sm" | "md" }) {
  return (
    <Avatar className={cn("rounded-xl after:rounded-xl", size === "sm" ? "size-9" : "size-10")}>
      {employee.photo_url && <AvatarImage src={employee.photo_url} alt="" className="rounded-xl object-cover" />}
      <AvatarFallback className="rounded-xl bg-brand-soft text-xs font-semibold text-brand-dark">{initialsOf(employee.full_name)}</AvatarFallback>
    </Avatar>
  )
}

import { useCallback, useMemo, useState } from "react"
import { Armchair, CircleAlert, Loader2, RefreshCw, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { TableChoice } from "@/features/pos/hooks/use-pos-order"
import { useApiResource } from "@/hooks/use-api-resource"
import { cn } from "@/lib/utils"
import { tableService } from "@/services/table.service"
import type { DiningTable } from "@/types/table"

const ALL_ACTIVE_TABLES = {
  search: "",
  table_area_id: null,
  is_active: true,
  min_capacity: null,
  max_capacity: null,
  sort_by: "table_number",
  sort_direction: "asc",
  page: 1,
  per_page: 100,
} as const

interface TablePickerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedId: number | null
  onSelect: (table: TableChoice) => void
}

/** Active tables grouped by area (needs tables.view). Occupancy is not tracked yet. */
export function TablePickerDialog({ open, onOpenChange, selectedId, onSelect }: TablePickerDialogProps) {
  const load = useCallback(async (signal: AbortSignal) => (await tableService.list({ ...ALL_ACTIVE_TABLES }, signal)).items, [])
  const { status, data, error, reload } = useApiResource(load)
  const [areaFilter, setAreaFilter] = useState<number | "all">("all")

  const tables = useMemo(() => (data ?? []).filter((table) => table.area?.is_active !== false), [data])
  const areas = useMemo(() => {
    const seen = new Map<number, string>()

    for (const table of tables) {
      if (table.area) {
        seen.set(table.area.id, table.area.name)
      }
    }

    return [...seen.entries()].map(([id, name]) => ({ id, name }))
  }, [tables])
  const visible = areaFilter === "all" ? tables : tables.filter((table) => table.table_area_id === areaFilter)

  const choose = (table: DiningTable) => {
    onSelect({ id: table.id, table_number: table.table_number, name: table.name, area: table.area?.name ?? "" })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Armchair className="size-5 text-brand" aria-hidden="true" />
            Pilih meja
          </DialogTitle>
          <DialogDescription>Pesanan makan di tempat dicatat ke meja yang dipilih.</DialogDescription>
        </DialogHeader>

        {status === "loading" ? (
          <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
            Memuat meja…
          </div>
        ) : status === "error" ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
            <p className="max-w-md text-sm text-muted-foreground">
              {error?.status === 403
                ? "Akun Anda belum punya izin melihat daftar meja (tables.view). Minta admin menambahkan izin itu ke role kasir, atau gunakan Bawa pulang."
                : (error?.message ?? "Daftar meja tidak dapat dimuat.")}
            </p>
            {error?.status !== 403 && (
              <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            )}
          </div>
        ) : tables.length === 0 ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Belum ada meja aktif. Tambahkan meja di menu Manajemen Meja.</p>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-4">
            {areas.length > 1 && (
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter area">
                {[{ id: "all" as const, name: "Semua area" }, ...areas].map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    aria-pressed={areaFilter === area.id}
                    onClick={() => setAreaFilter(area.id)}
                    className={cn(
                      "h-10 rounded-full px-4 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      areaFilter === area.id ? "bg-brand text-white" : "bg-stone-100 text-stone-700 hover:bg-stone-200",
                    )}
                  >
                    {area.name}
                  </button>
                ))}
              </div>
            )}
            <div className="grid min-h-0 grid-cols-3 gap-3 overflow-y-auto pb-1 sm:grid-cols-4 md:grid-cols-5">
              {visible.map((table) => {
                const isSelected = table.id === selectedId

                return (
                  <button
                    key={table.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => choose(table)}
                    className={cn(
                      "flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border-2 p-2 text-center transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95",
                      isSelected ? "border-brand bg-brand text-white shadow-brand" : "border-border bg-card hover:border-brand/50 hover:bg-brand-light/40",
                    )}
                  >
                    <span className="font-mono text-xl font-extrabold">{table.table_number}</span>
                    {table.name && <span className="line-clamp-1 text-[11px] opacity-80">{table.name}</span>}
                    <span className={cn("flex items-center gap-1 text-[11px]", isSelected ? "text-white/90" : "text-muted-foreground")}>
                      <Users className="size-3" aria-hidden="true" />
                      {table.capacity}
                      {areaFilter === "all" && table.area && ` · ${table.area.name}`}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

import { RefreshCw, type LucideIcon } from "lucide-react"

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const numberFormatter = new Intl.NumberFormat("id-ID")

export type StatCardState =
  | { status: "loading" }
  | { status: "success"; value: number }
  | { status: "error"; onRetry: () => void }

interface StatCardProps {
  icon: LucideIcon
  title: string
  /** Caption under the value once it has loaded, e.g. "Karyawan terdaftar". */
  description: string
  state: StatCardState
}

export function StatCard({ icon: Icon, title, description, state }: StatCardProps) {
  return (
    <article
      aria-busy={state.status === "loading"}
      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 transition-[border-color,box-shadow] duration-200 hover:border-brand/30 hover:shadow-soft"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-brand/0 via-brand/50 to-brand/0 opacity-0 transition-opacity group-hover:opacity-100"
      />
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>

      <div className="mt-2 flex h-9 items-center">
        {state.status === "loading" && (
          <>
            <Skeleton className="h-8 w-20 rounded-lg" />
            <span className="sr-only">Memuat {title.toLowerCase()}</span>
          </>
        )}
        {state.status === "success" && (
          <p className="animate-in text-3xl font-semibold tracking-tight text-foreground tabular-nums duration-300 fade-in-0">
            {numberFormatter.format(state.value)}
          </p>
        )}
        {state.status === "error" && (
          <p className="text-3xl font-semibold tracking-tight text-stone-300" aria-hidden="true">
            —
          </p>
        )}
      </div>

      <div className="mt-3 flex min-h-5 items-center gap-1.5 text-xs text-muted-foreground">
        {state.status === "error" ? (
          <>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-red-400" />
            <span>Gagal memuat.</span>
            <button
              type="button"
              onClick={state.onRetry}
              className="inline-flex items-center gap-1 rounded-md font-medium text-brand-dark underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              Coba lagi
            </button>
          </>
        ) : (
          <>
            <span
              aria-hidden="true"
              className={cn("size-1.5 rounded-full", state.status === "success" ? "bg-emerald-500" : "bg-stone-300")}
            />
            {state.status === "success" ? description : "Memuat data…"}
          </>
        )}
      </div>
    </article>
  )
}

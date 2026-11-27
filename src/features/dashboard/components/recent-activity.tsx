import { History } from "lucide-react"

import { EmptyState } from "@/components/shared/empty-state"

export function RecentActivity() {
  return (
    <section
      aria-labelledby="recent-activity-title"
      className="flex h-full flex-col rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div>
        <h2 id="recent-activity-title" className="text-base font-semibold text-foreground">
          Aktivitas Terbaru
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Aktivitas terbaru di sistem.</p>
      </div>

      <EmptyState
        icon={History}
        title="Belum ada aktivitas"
        description="Riwayat aktivitas akan tampil di sini setelah modul log aktivitas terhubung ke API."
        className="flex-1 py-10"
      />
    </section>
  )
}

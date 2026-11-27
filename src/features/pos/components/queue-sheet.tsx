import { useCallback, useEffect, useState } from "react"
import { BellRing, Check, ListOrdered, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { describePosError, orderTypeLabels } from "@/features/pos/lib/pos-messages"
import { useApiResource } from "@/hooks/use-api-resource"
import { posService } from "@/services/pos.service"
import type { PosQueue } from "@/types/pos"

const REFRESH_MS = 10_000

interface QueueSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  canManage: boolean
}

/** Today's queue: now serving, called and waiting numbers. Refreshes while open. */
export function QueueSheet({ open, onOpenChange, canManage }: QueueSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-border p-5">
          <SheetTitle className="flex items-center gap-2 text-lg">
            <ListOrdered className="size-5 text-brand" aria-hidden="true" />
            Antrean hari ini
          </SheetTitle>
          <SheetDescription>Panggil nomor saat pesanan siap, lalu tandai selesai saat sudah diambil.</SheetDescription>
        </SheetHeader>
        {open && <QueueBoardView canManage={canManage} />}
      </SheetContent>
    </Sheet>
  )
}

function QueueBoardView({ canManage }: { canManage: boolean }) {
  const load = useCallback((signal: AbortSignal) => posService.queueBoard(signal), [])
  const { status, data, error, reload } = useApiResource(load)
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => void reload().catch(() => undefined), REFRESH_MS)

    return () => window.clearInterval(timer)
  }, [reload])

  const update = async (queue: PosQueue, next: "CALLED" | "COMPLETED") => {
    setBusyId(queue.id)

    try {
      await posService.updateQueue(queue.id, next)
      await reload().catch(() => undefined)
    } catch (updateError) {
      toast.error("Antrean gagal diperbarui", { description: describePosError(updateError, "Silakan coba lagi.") })
    } finally {
      setBusyId(null)
    }
  }

  if (status === "loading" && !data) {
    return (
      <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        Memuat antrean…
      </p>
    )
  }

  if (!data) {
    return <p className="px-5 py-12 text-center text-sm text-red-700">{describePosError(error, "Antrean tidak dapat dimuat.")}</p>
  }

  const row = (queue: PosQueue) => (
    <li key={queue.id} className="flex items-center gap-3 px-5 py-3">
      <span className="w-20 font-mono text-xl font-black text-foreground">{queue.queue_number}</span>
      <span className="min-w-0 flex-1 text-xs text-muted-foreground">
        {orderTypeLabels[queue.order_type]}
        {queue.transaction?.table && ` · Meja ${queue.transaction.table.table_number}`}
      </span>
      {canManage && (
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" disabled={busyId === queue.id} onClick={() => void update(queue, "CALLED")} className="h-9 gap-1 rounded-lg">
            <BellRing className="size-3.5" aria-hidden="true" />
            {queue.queue_status === "CALLED" ? "Ulang" : "Panggil"}
          </Button>
          <Button size="sm" disabled={busyId === queue.id} onClick={() => void update(queue, "COMPLETED")} className="h-9 gap-1 rounded-lg">
            <Check className="size-3.5" aria-hidden="true" />
            Selesai
          </Button>
        </div>
      )}
    </li>
  )

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="m-5 rounded-3xl bg-stone-900 px-6 py-5 text-center text-white">
        <p className="text-xs font-semibold tracking-wider text-white/60 uppercase">Sedang dipanggil</p>
        <p className="text-6xl font-black tracking-tight">{data.now_serving?.queue_number ?? "—"}</p>
        <p className="mt-1 text-sm text-white/70">{data.waiting_count} antrean menunggu</p>
      </div>

      {data.called.length > 0 && (
        <section>
          <h3 className="px-5 pt-2 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">Sudah dipanggil</h3>
          <ul className="divide-y divide-border">{data.called.map(row)}</ul>
        </section>
      )}

      <section>
        <h3 className="px-5 pt-4 pb-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">Menunggu</h3>
        {data.waiting.length === 0 ? <p className="px-5 py-6 text-sm text-muted-foreground">Tidak ada antrean menunggu.</p> : <ul className="divide-y divide-border">{data.waiting.map(row)}</ul>}
      </section>
    </div>
  )
}

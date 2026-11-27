import { ExternalLink, MonitorSmartphone } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Same window name every time, so the cashier tab is reused instead of opening duplicates. */
const POS_WINDOW_NAME = "pos-kasir"

/**
 * Opens the cashier screen in its own tab. window.open (without "noopener") copies this tab's
 * sessionStorage, so a session that is not "remembered" still works in the new tab.
 */
function openPosWindow(): void {
  const posWindow = window.open("/pos", POS_WINDOW_NAME)

  if (!posWindow) {
    // Pop-up blocked: open the cashier in this tab instead.
    window.location.assign("/pos")

    return
  }

  posWindow.focus()
}

/** Dashboard entry point to the cashier (POS). Shown with pos.view. */
export function PosLaunchCard() {
  return (
    <section
      aria-labelledby="pos-launch-title"
      className="relative flex flex-col gap-4 overflow-hidden rounded-2xl bg-stone-900 p-5 text-white shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <span aria-hidden="true" className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-brand/30 blur-3xl" />
      <div className="relative flex items-center gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-brand shadow-brand">
          <MonitorSmartphone className="size-7" aria-hidden="true" />
        </span>
        <div>
          <h2 id="pos-launch-title" className="text-lg font-extrabold">
            Kasir (POS)
          </h2>
          <p className="text-sm text-white/70">Layar transaksi penuh: pilih menu, terima pembayaran tunai, QRIS, atau debit, lalu cetak struk.</p>
        </div>
      </div>
      <Button onClick={openPosWindow} className="relative h-12 shrink-0 gap-2 rounded-xl px-5 text-base font-bold shadow-brand">
        Buka Kasir
        <ExternalLink className="size-4" aria-hidden="true" />
      </Button>
    </section>
  )
}

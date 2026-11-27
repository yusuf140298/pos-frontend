import { useCallback, useEffect, useMemo, useState } from "react"
import { ListOrdered, Loader2, LogOut, Printer, ReceiptText, RefreshCw, Search, ShoppingBag, UtensilsCrossed, X } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { toast } from "sonner"

import { AppLogoMark } from "@/components/shared/app-logo"
import { FullPageStatus } from "@/components/shared/full-page-status"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { CartPanel } from "@/features/pos/components/cart-panel"
import { BundleTile, CategoryRail, MenuTile, type CatalogFilter } from "@/features/pos/components/catalog-view"
import { HistorySheet } from "@/features/pos/components/history-sheet"
import { OptionDialog, type OptionDialogRequest } from "@/features/pos/components/option-dialog"
import { PaymentDialog } from "@/features/pos/components/payment-dialog"
import { QueueSheet } from "@/features/pos/components/queue-sheet"
import { TablePickerDialog } from "@/features/pos/components/table-picker-dialog"
import { usePosOrder } from "@/features/pos/hooks/use-pos-order"
import { hasOptions } from "@/features/pos/lib/pos-catalog"
import { describePosError } from "@/features/pos/lib/pos-messages"
import { readPaperWidth, savePaperWidth, type PaperWidth } from "@/features/pos/lib/pos-print"
import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"
import { useApiResource } from "@/hooks/use-api-resource"
import { formatRupiah } from "@/lib/currency"
import { cn } from "@/lib/utils"
import { posService } from "@/services/pos.service"
import type { CatalogBundle, CatalogMenu, PosTransaction, PosTransactionItem } from "@/types/pos"

const clockFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })

function useClock(): string {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000)

    return () => window.clearInterval(timer)
  }, [])

  return clockFormatter.format(now)
}

/**
 * Full-screen cashier (POS), outside the admin layout. Opened from the dashboard in its own
 * tab. Menus on the left, the order on the right; prices and promotions come from the server.
 */
export default function PosPage() {
  const { can } = useAuth()

  if (!can("pos.view")) {
    return (
      <FullPageStatus
        title="Tidak ada akses kasir"
        description="Akun Anda belum memiliki izin membuka kasir (pos.view). Hubungi administrator."
        action={
          <Button asChild variant="outline" className="h-10 rounded-xl px-4">
            <a href="/dashboard">Ke dashboard</a>
          </Button>
        }
      />
    )
  }

  return <PosScreen />
}

function PosScreen() {
  const { can, user } = useAuth()
  const { name: storeName } = useStoreBranding()
  const navigate = useNavigate()
  const clock = useClock()
  const order = usePosOrder()
  const canCreate = can("pos.create")

  const loadCatalog = useCallback((signal: AbortSignal) => posService.catalog(signal), [])
  const catalog = useApiResource(loadCatalog)

  const [filter, setFilter] = useState<CatalogFilter>("all")
  const [search, setSearch] = useState("")
  const [optionQueue, setOptionQueue] = useState<OptionDialogRequest[]>([])
  const [dialogSession, setDialogSession] = useState(0)
  const [isTablePickerOpen, setIsTablePickerOpen] = useState(false)
  const [payment, setPayment] = useState<{ open: boolean; session: number }>({ open: false, session: 0 })
  const [isHistoryOpen, setIsHistoryOpen] = useState(false)
  const [isQueueOpen, setIsQueueOpen] = useState(false)
  const [isCartSheetOpen, setIsCartSheetOpen] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [discardReason, setDiscardReason] = useState("")
  const [paper, setPaper] = useState<PaperWidth>(readPaperWidth)

  useEffect(() => {
    const previous = document.title
    document.title = `Kasir · ${storeName}`

    return () => {
      document.title = previous
    }
  }, [storeName])

  /** Every orderable menu by id (regular and promotional sections). */
  const menusById = useMemo(() => {
    const map = new Map<number, CatalogMenu>()

    for (const menu of [...(catalog.data?.sections.REGULAR_MENUS ?? []), ...(catalog.data?.sections.PROMOTIONAL_MENUS ?? [])]) {
      map.set(menu.id, map.get(menu.id) ?? menu)
    }

    return map
  }, [catalog.data])

  const query = search.trim().toLowerCase()

  const visibleMenus = useMemo(() => {
    const sections = catalog.data?.sections

    if (!sections || filter === "bundles") {
      return []
    }

    const source = filter === "promo" ? sections.PROMOTIONAL_MENUS : sections.REGULAR_MENUS

    return source
      .filter((menu) => (typeof filter === "number" ? menu.category.id === filter : true))
      .filter((menu) => query === "" || menu.name.toLowerCase().includes(query) || menu.code.toLowerCase().includes(query))
  }, [catalog.data, filter, query])

  const visibleBundles = useMemo(() => {
    const bundles = catalog.data?.sections.BUNDLES ?? []

    return filter === "all" || filter === "bundles" || filter === "promo" ? bundles.filter((bundle) => query === "" || bundle.name.toLowerCase().includes(query)) : []
  }, [catalog.data, filter, query])

  const isLocked = !canCreate || (order.transaction !== null && order.transaction.status !== "DRAFT")
  const currentRequest = optionQueue[0] ?? null

  const selectMenu = (menu: CatalogMenu) => {
    if (hasOptions(menu)) {
      setDialogSession((session) => session + 1)
      setOptionQueue([{ menu }])
    } else {
      void order.addItem({ menu_id: menu.id, quantity: 1, options: [], notes: null })
    }
  }

  const selectBundle = async (bundle: CatalogBundle) => {
    const requests: OptionDialogRequest[] = []

    for (const [index, item] of bundle.items.entries()) {
      const menu = menusById.get(item.menu_id)

      if (!menu) {
        toast.error("Menu paket tidak tersedia", { description: `${item.menu_name} sedang tidak bisa dipesan.` })

        return
      }

      if (hasOptions(menu)) {
        requests.push({ menu, quantity: item.quantity, context: `${bundle.name} · menu ${index + 1} dari ${bundle.items.length}` })
      } else {
        await order.addItem({ menu_id: menu.id, quantity: item.quantity, options: [], notes: null })
      }
    }

    if (requests.length > 0) {
      setDialogSession((session) => session + 1)
      setOptionQueue(requests)
    }
  }

  const editLine = (item: PosTransactionItem) => {
    const menu = menusById.get(item.menu_id)

    if (!menu) {
      toast.error("Menu tidak bisa diubah", { description: "Menu ini sedang tidak tersedia di katalog. Ubah jumlahnya saja atau hapus." })

      return
    }

    setDialogSession((session) => session + 1)
    setOptionQueue([
      {
        menu,
        itemId: item.id,
        quantity: item.quantity,
        selection: Object.fromEntries(item.options.map((option) => [option.menu_option_id, option.quantity])),
        notes: item.notes,
      },
    ])
  }

  const startPayment = async () => {
    const result = await order.checkout()

    if (result?.status === "PENDING_PAYMENT") {
      setIsCartSheetOpen(false)
      setPayment((current) => ({ open: true, session: current.session + 1 }))
    }
  }

  const resume = (transaction: PosTransaction) => {
    order.replace(transaction)
    setIsHistoryOpen(false)

    if (transaction.status === "PENDING_PAYMENT") {
      setPayment((current) => ({ open: true, session: current.session + 1 }))
    }
  }

  const exitPos = () => {
    if (window.opener) {
      window.close()
    } else {
      navigate("/dashboard")
    }
  }

  const itemCount = (order.transaction?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
  const promoCount = catalog.data?.sections.PROMOTIONAL_MENUS.length ?? 0
  const bundleCount = catalog.data?.sections.BUNDLES.length ?? 0

  const cartPanel = (
    <CartPanel
      order={order}
      canCreate={canCreate}
      canCheckout={can("pos.checkout")}
      onEditLine={editLine}
      onPickTable={() => setIsTablePickerOpen(true)}
      onPay={() => void (order.transaction?.status === "PENDING_PAYMENT" ? setPayment((current) => ({ open: true, session: current.session + 1 })) : startPayment())}
      onDiscard={() => {
        setDiscardReason("")
        setDiscardOpen(true)
      }}
    />
  )

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-stone-100 text-foreground">
      <header className="flex h-16 shrink-0 items-center gap-3 bg-stone-900 px-3 text-white sm:px-4">
        <AppLogoMark className="size-10" />
        <div className="min-w-0">
          <p className="truncate text-base leading-tight font-extrabold">{storeName}</p>
          <p className="truncate text-xs text-white/60">
            Kasir · {user?.employee?.full_name ?? user?.name} · {clock}
          </p>
        </div>

        <div className="relative ml-auto hidden max-w-md flex-1 md:block">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-white/50" aria-hidden="true" />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cari menu…"
            aria-label="Cari menu"
            className="h-11 rounded-xl border-white/10 bg-white/10 pr-9 pl-10 text-white placeholder:text-white/50 focus-visible:bg-white/15 [&::-webkit-search-cancel-button]:hidden"
          />
          {search !== "" && (
            <button type="button" onClick={() => setSearch("")} aria-label="Hapus pencarian" className="absolute top-1/2 right-2 rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white">
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="ml-auto flex items-center gap-1.5 md:ml-0">
          {can("pos.queue_view") && <HeaderButton icon={ListOrdered} label="Antrean" onClick={() => setIsQueueOpen(true)} />}
          <HeaderButton icon={ReceiptText} label="Riwayat" onClick={() => setIsHistoryOpen(true)} />
          <HeaderButton
            icon={Printer}
            label={`${paper} mm`}
            title="Ukuran kertas struk"
            onClick={() => {
              const next = paper === "80" ? "58" : "80"
              setPaper(next)
              savePaperWidth(next)
              toast.info(`Kertas struk ${next} mm`, { id: "pos-paper" })
            }}
          />
          <HeaderButton icon={LogOut} label="Keluar" onClick={exitPos} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {catalog.data && (
          <CategoryRail categories={catalog.data.categories} value={filter} onChange={setFilter} promoCount={promoCount} bundleCount={bundleCount} />
        )}

        <main className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="relative px-3 pt-3 md:hidden">
            <Search className="pointer-events-none absolute top-1/2 left-6 mt-1.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari menu…" aria-label="Cari menu" className="h-11 rounded-xl bg-card pl-10" />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-24 lg:p-4 lg:pb-4">
            {catalog.status === "loading" && !catalog.data ? (
              <div className="flex h-full items-center justify-center gap-2 text-muted-foreground">
                <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                Memuat menu…
              </div>
            ) : catalog.status === "error" && !catalog.data ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <p className="max-w-sm text-sm text-red-700">{describePosError(catalog.error, "Menu tidak dapat dimuat.")}</p>
                <Button variant="outline" className="h-11 gap-2 rounded-xl" onClick={() => void catalog.reload().catch(() => undefined)}>
                  <RefreshCw className="size-4" aria-hidden="true" />
                  Coba lagi
                </Button>
              </div>
            ) : visibleMenus.length === 0 && visibleBundles.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-muted-foreground">
                <UtensilsCrossed className="size-10 text-stone-300" aria-hidden="true" />
                {query !== "" ? `Tidak ada menu "${search}".` : "Belum ada menu yang bisa dipesan di sini."}
              </div>
            ) : (
              <div className="space-y-6">
                {visibleBundles.length > 0 && (
                  <section aria-label="Paket hemat" className="space-y-3">
                    <h2 className="text-sm font-extrabold tracking-wide text-stone-600 uppercase">Paket hemat</h2>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                      {visibleBundles.map((bundle) => (
                        <BundleTile key={bundle.promotion_id} bundle={bundle} disabled={isLocked} onSelect={(selected) => void selectBundle(selected)} />
                      ))}
                    </div>
                  </section>
                )}
                {visibleMenus.length > 0 && (
                  <section aria-label="Menu" className="space-y-3">
                    {visibleBundles.length > 0 && <h2 className="text-sm font-extrabold tracking-wide text-stone-600 uppercase">{filter === "promo" ? "Menu promo" : "Menu"}</h2>}
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
                      {visibleMenus.map((menu) => (
                        <MenuTile key={menu.id} menu={menu} disabled={isLocked} onSelect={selectMenu} />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border bg-card px-4 py-2 text-xs text-muted-foreground">
            <span>{isLocked && order.transaction?.status === "PENDING_PAYMENT" ? "Pesanan menunggu pembayaran. Ubah pesanan dari layar pembayaran." : "Ketuk menu untuk menambahkan ke pesanan."}</span>
            <button type="button" onClick={() => void catalog.reload().catch(() => undefined)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium hover:bg-muted hover:text-foreground">
              <RefreshCw className="size-3.5" aria-hidden="true" />
              Perbarui menu
            </button>
          </div>
        </main>

        <div className="hidden w-100 shrink-0 border-l border-border lg:block xl:w-110">{cartPanel}</div>
      </div>

      <div className="fixed inset-x-3 bottom-3 lg:hidden">
        <Button onClick={() => setIsCartSheetOpen(true)} className="h-16 w-full justify-between rounded-2xl px-5 text-lg font-extrabold shadow-brand">
          <span className="flex items-center gap-2">
            <ShoppingBag className="size-5" aria-hidden="true" />
            Pesanan ({itemCount})
          </span>
          <span className="tabular-nums">{formatRupiah(order.transaction?.grand_total ?? 0)}</span>
        </Button>
      </div>

      <Sheet open={isCartSheetOpen} onOpenChange={setIsCartSheetOpen}>
        <SheetContent side="right" className="w-full p-0 sm:max-w-md">
          <SheetTitle className="sr-only">Pesanan</SheetTitle>
          {cartPanel}
        </SheetContent>
      </Sheet>

      {currentRequest && (
        <OptionDialog
          key={`${dialogSession}-${optionQueue.length}`}
          request={currentRequest}
          onOpenChange={(open) => !open && setOptionQueue([])}
          onSubmit={(input, itemId) => {
            void (itemId ? order.updateItem(itemId, { quantity: input.quantity, options: input.options, notes: input.notes }) : order.addItem(input))
            setOptionQueue((queue) => queue.slice(1))
          }}
        />
      )}

      <TablePickerDialog
        open={isTablePickerOpen}
        onOpenChange={setIsTablePickerOpen}
        selectedId={order.table?.id ?? null}
        onSelect={(table) => void order.changeOrderType("DINE_IN", table)}
      />

      {order.transaction && order.transaction.status !== "DRAFT" && (
        <PaymentDialog
          key={payment.session}
          transaction={order.transaction}
          open={payment.open}
          onOpenChange={(open) => setPayment((current) => ({ ...current, open }))}
          canConfirmDebit={can("pos.payment_confirm")}
          paper={paper}
          onReopened={(reopened) => order.replace(reopened)}
          onPaid={(paid) => order.replace(paid)}
          onFinish={() => {
            setPayment((current) => ({ ...current, open: false }))
            order.replace(null)
            void catalog.reload().catch(() => undefined)
          }}
        />
      )}

      <HistorySheet
        open={isHistoryOpen}
        onOpenChange={setIsHistoryOpen}
        paper={paper}
        canCancel={can("pos.cancel")}
        canRefund={can("pos.refund")}
        activeId={order.transaction?.id ?? null}
        onResume={resume}
      />

      <QueueSheet open={isQueueOpen} onOpenChange={setIsQueueOpen} canManage={can("pos.queue_manage")} />

      <AlertDialog open={discardOpen} onOpenChange={setDiscardOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Batalkan pesanan ini?</AlertDialogTitle>
            <AlertDialogDescription>
              {order.transaction?.transaction_number
                ? `Pesanan ${order.transaction.transaction_number} akan dibatalkan dan tetap tercatat di riwayat.`
                : "Semua menu di pesanan ini akan dihapus."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {order.transaction?.transaction_number && (
            <Textarea value={discardReason} onChange={(event) => setDiscardReason(event.target.value)} maxLength={255} rows={2} placeholder="Alasan pembatalan" aria-label="Alasan pembatalan" className="resize-none rounded-xl" />
          )}
          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="outline" className="h-11 rounded-xl px-4">
                Kembali
              </Button>
            </AlertDialogCancel>
            <Button
              disabled={order.isBusy || (Boolean(order.transaction?.transaction_number) && discardReason.trim() === "")}
              onClick={() =>
                void order.discard(discardReason.trim() || "Dibatalkan kasir").then((done) => {
                  if (done) {
                    setDiscardOpen(false)
                    setIsCartSheetOpen(false)
                  }
                })
              }
              className="h-11 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-700"
            >
              Ya, batalkan
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {order.isRestoring && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm">
          <p className="flex items-center gap-2 rounded-2xl bg-card px-5 py-4 font-semibold shadow-soft">
            <Loader2 className="size-5 animate-spin text-brand" aria-hidden="true" />
            Memulihkan pesanan terakhir…
          </p>
        </div>
      )}
    </div>
  )
}

function HeaderButton({ icon: Icon, label, onClick, title }: { icon: typeof Search; label: string; onClick: () => void; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className={cn("flex h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 text-[11px] font-semibold text-white/80 transition-colors outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-white/60 sm:px-3")}
    >
      <Icon className="size-4.5" aria-hidden="true" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

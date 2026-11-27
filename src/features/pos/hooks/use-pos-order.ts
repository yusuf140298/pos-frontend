import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import { describePosError } from "@/features/pos/lib/pos-messages"
import { posService } from "@/services/pos.service"
import type { CartItemInput, PosOrderType, PosTransaction } from "@/types/pos"

const ACTIVE_KEY = "pos.activeTransactionId"
const ORDER_TYPE_KEY = "pos.orderType"

export interface TableChoice {
  id: number
  table_number: string
  name: string | null
  area: string
}

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

function storageSet(key: string, value: string | null): void {
  try {
    if (value === null) {
      window.localStorage.removeItem(key)
    } else {
      window.localStorage.setItem(key, value)
    }
  } catch {
    // Storage unavailable: the order simply is not resumed after a reload.
  }
}

/** A cart can be resumed while it is a draft or waiting for payment. */
const isOpen = (transaction: PosTransaction) => transaction.status === "DRAFT" || transaction.status === "PENDING_PAYMENT"

/**
 * The order being rung up. The server is the source of truth: every change is sent to the API
 * and the returned transaction (prices, promotions, totals) replaces the local copy. Calls run
 * one after another, so quick taps cannot race. The active order survives a page reload.
 */
export function usePosOrder() {
  const [transaction, setTransaction] = useState<PosTransaction | null>(null)
  const [isRestoring, setIsRestoring] = useState(() => storageGet(ACTIVE_KEY) !== null)
  const [busyCount, setBusyCount] = useState(0)
  const [orderType, setOrderType] = useState<PosOrderType>(() => (storageGet(ORDER_TYPE_KEY) === "DINE_IN" ? "DINE_IN" : "TAKE_AWAY"))
  const [table, setTable] = useState<TableChoice | null>(null)
  const queueRef = useRef<Promise<unknown>>(Promise.resolve())
  const transactionRef = useRef<PosTransaction | null>(null)

  const apply = useCallback((next: PosTransaction | null) => {
    transactionRef.current = next
    setTransaction(next)
    storageSet(ACTIVE_KEY, next && isOpen(next) ? String(next.id) : null)

    if (next?.order_type) {
      setOrderType(next.order_type)
    }

    if (next) {
      setTable(next.table ? { id: next.table.id, table_number: next.table.table_number, name: next.table.name, area: next.table.area.name } : null)
    }
  }, [])

  useEffect(() => {
    const storedId = Number(storageGet(ACTIVE_KEY))

    if (!storedId) {
      return
    }

    const controller = new AbortController()

    posService
      .getTransaction(storedId, controller.signal)
      .then((restored) => apply(isOpen(restored) ? restored : null))
      .catch(() => {
        if (!controller.signal.aborted) {
          apply(null)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsRestoring(false)
        }
      })

    return () => controller.abort()
  }, [apply])

  /** Runs `operation` after the previous one; shows the error and resolves null on failure. */
  const run = useCallback(
    <T>(operation: () => Promise<T>, failureTitle: string): Promise<T | null> => {
      const next = queueRef.current.then(async () => {
        setBusyCount((count) => count + 1)

        try {
          return await operation()
        } catch (error) {
          toast.error(failureTitle, { id: "pos-error", description: describePosError(error, "Silakan coba lagi.") })

          return null
        } finally {
          setBusyCount((count) => count - 1)
        }
      })
      queueRef.current = next.catch(() => undefined)

      return next
    },
    [],
  )

  /** The draft cart id, creating the cart (with the chosen order type) when there is none. */
  const ensureCart = useCallback(async (): Promise<number> => {
    const current = transactionRef.current

    if (current && current.status === "DRAFT") {
      return current.id
    }

    const created = await posService.createCart(orderType, orderType === "DINE_IN" ? (table?.id ?? null) : null)
    apply(created)

    return created.id
  }, [apply, orderType, table])

  const addItem = useCallback(
    (item: CartItemInput) =>
      run(async () => {
        const cartId = await ensureCart()
        const updated = await posService.addItem(cartId, item)
        apply(updated)

        return updated
      }, "Menu gagal ditambahkan"),
    [apply, ensureCart, run],
  )

  const updateItem = useCallback(
    (itemId: number, changes: Partial<CartItemInput>) =>
      run(async () => {
        const current = transactionRef.current

        if (!current) {
          return null
        }

        const updated = await posService.updateItem(current.id, itemId, changes)
        apply(updated)

        return updated
      }, "Item gagal diubah"),
    [apply, run],
  )

  const removeItem = useCallback(
    (itemId: number) =>
      run(async () => {
        const current = transactionRef.current

        if (!current) {
          return null
        }

        const updated = await posService.removeItem(current.id, itemId)
        apply(updated)

        return updated
      }, "Item gagal dihapus"),
    [apply, run],
  )

  const applyPromotionCode = useCallback(
    (code: string | null) =>
      run(async () => {
        const cartId = await ensureCart()
        const updated = await posService.recalculate(cartId, code)
        apply(updated)

        return updated
      }, "Kode promo gagal diterapkan"),
    [apply, ensureCart, run],
  )

  /** Sets dine-in / take-away (and the table) on the cart, or locally before there is one. */
  const changeOrderType = useCallback(
    (nextType: PosOrderType, nextTable: TableChoice | null) =>
      run(async () => {
        storageSet(ORDER_TYPE_KEY, nextType)
        const current = transactionRef.current

        if (!current || current.status !== "DRAFT") {
          setOrderType(nextType)
          setTable(nextType === "DINE_IN" ? nextTable : null)

          return current
        }

        const updated = await posService.setOrderType(current.id, nextType, nextType === "DINE_IN" ? (nextTable?.id ?? null) : null)
        apply(updated)

        return updated
      }, "Tipe pesanan gagal diubah"),
    [apply, run],
  )

  const checkout = useCallback(
    () =>
      run(async () => {
        const current = transactionRef.current

        if (!current) {
          return null
        }

        if (current.status === "PENDING_PAYMENT") {
          return current
        }

        // The order type may have been chosen before the cart existed.
        if (current.order_type === null || current.order_type !== orderType) {
          apply(await posService.setOrderType(current.id, orderType, orderType === "DINE_IN" ? (table?.id ?? null) : null))
        }

        const updated = await posService.checkout(current.id)
        apply(updated)

        return updated
      }, "Pesanan gagal diproses"),
    [apply, orderType, run, table],
  )

  const reopen = useCallback(
    () =>
      run(async () => {
        const current = transactionRef.current

        if (!current) {
          return null
        }

        const updated = await posService.reopen(current.id)
        apply(updated)

        return updated
      }, "Pesanan gagal dibuka kembali"),
    [apply, run],
  )

  /** Removes the order: a fresh draft is deleted, a numbered one is cancelled with a reason. */
  const discard = useCallback(
    (reason: string) =>
      run(async () => {
        const current = transactionRef.current

        if (!current) {
          return true
        }

        if (current.transaction_number === null && current.status === "DRAFT") {
          await posService.deleteCart(current.id)
        } else {
          await posService.cancel(current.id, reason)
        }

        apply(null)

        return true
      }, "Pesanan gagal dibatalkan"),
    [apply, run],
  )

  /** Replaces the order with one from the server (after a payment, or resuming from history). */
  const replace = useCallback((next: PosTransaction | null) => apply(next), [apply])

  return {
    transaction,
    isRestoring,
    isBusy: busyCount > 0,
    orderType,
    table,
    addItem,
    updateItem,
    removeItem,
    applyPromotionCode,
    changeOrderType,
    checkout,
    reopen,
    discard,
    replace,
  }
}

export type PosOrder = ReturnType<typeof usePosOrder>

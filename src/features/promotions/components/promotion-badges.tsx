import { KeyRound, UserX, Zap } from "lucide-react"

import { TypeBadge } from "@/features/menus/components/menu-list-ui"
import { periodState, periodStates, promotionTypeDefinition } from "@/features/promotions/config/promotion-types"
import { cn } from "@/lib/utils"
import type { Promotion, PromotionType } from "@/types/promotion"

export function PromotionTypeBadge({ type }: { type: PromotionType }) {
  const definition = promotionTypeDefinition(type)

  return <TypeBadge icon={definition.icon} label={definition.label} className={definition.badgeClassName} />
}

/** Scheduled / running / ended, from the period only (the active switch is shown separately). */
export function PeriodBadge({ promotion }: { promotion: Pick<Promotion, "start_at" | "end_at"> }) {
  const state = periodStates[periodState(promotion)]

  return <span className={cn("inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset", state.className)}>{state.label}</span>
}

/** The promo code, or "Otomatis" for promotions that apply without a code. */
export function PromotionCodeBadge({ code }: { code: string | null }) {
  return code ? (
    <span className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-1.5 py-0.5 font-mono text-xs font-medium text-stone-700 ring-1 ring-stone-200 ring-inset">
      <KeyRound className="size-3" aria-hidden="true" />
      {code}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset">
      <Zap className="size-3" aria-hidden="true" />
      Otomatis
    </span>
  )
}

/**
 * A per-customer limit needs a customer on the transaction; the POS does not record customers
 * yet, so such a promotion never applies.
 */
export function CustomerLimitBadge() {
  return (
    <span
      title="Promosi dengan kuota per pelanggan hanya berlaku bila transaksi mencatat pelanggan. Kasir belum mencatat pelanggan."
      className="inline-flex items-center gap-1 rounded-md bg-red-50 px-1.5 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-200 ring-inset"
    >
      <UserX className="size-3" aria-hidden="true" />
      Tidak berlaku di kasir
    </span>
  )
}

import { useCallback } from "react"
import { BadgePercent, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { CustomerLimitBadge, PromotionCodeBadge, PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { describeBenefit } from "@/features/promotions/config/promotion-types"
import { useApiResource } from "@/hooks/use-api-resource"
import { promotionService } from "@/services/promotion.service"

const AVAILABLE_NOW = {
  scope: "available",
  search: "",
  promotion_type: null,
  is_active: null,
  start_date: null,
  end_date: null,
  sort_by: "priority",
  sort_direction: "desc",
  page: 1,
  per_page: 50,
} as const

interface AvailablePromotionsProps {
  /** The code currently entered in the simulator. */
  activeCode: string
  onUseCode: (code: string) => void
}

/**
 * Promotions usable right now (active, in period and schedule, quota left). Code promotions
 * only apply when their code is entered, so each one offers to fill it in.
 */
export function AvailablePromotions({ activeCode, onUseCode }: AvailablePromotionsProps) {
  const load = useCallback(async (signal: AbortSignal) => (await promotionService.list({ ...AVAILABLE_NOW }, signal)).items, [])
  const { status, data } = useApiResource(load)

  return (
    <section aria-label="Promo tersedia sekarang" className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-soft">
      <h2 className="flex items-center gap-2 font-semibold text-foreground">
        <BadgePercent className="size-5 text-brand" aria-hidden="true" />
        Promo tersedia sekarang
      </h2>

      {status === "loading" ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Memuat promo…
        </p>
      ) : status === "error" ? (
        <p className="text-sm text-red-700">Daftar promo tidak dapat dimuat.</p>
      ) : (data ?? []).length === 0 ? (
        <p className="text-sm text-muted-foreground">Tidak ada promo yang bisa dipakai saat ini (cek status aktif, periode, jadwal, dan kuota).</p>
      ) : (
        <ul className="divide-y divide-border">
          {data?.map((promotion) => (
            <li key={promotion.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="truncate text-sm font-semibold text-foreground">{promotion.name}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <PromotionTypeBadge type={promotion.promotion_type} />
                  <PromotionCodeBadge code={promotion.code} />
                  {promotion.usage_limit_per_customer !== null && <CustomerLimitBadge />}
                </div>
                <p className="text-xs text-muted-foreground">{describeBenefit(promotion)}</p>
              </div>
              {promotion.code && (
                <Button
                  type="button"
                  size="sm"
                  variant={activeCode === promotion.code ? "default" : "outline"}
                  onClick={() => onUseCode(promotion.code ?? "")}
                  className="h-9 rounded-lg"
                >
                  {activeCode === promotion.code ? "Kode dipakai" : "Pakai kode"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

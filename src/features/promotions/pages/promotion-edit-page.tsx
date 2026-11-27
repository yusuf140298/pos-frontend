import { useCallback } from "react"
import { CircleAlert } from "lucide-react"
import { useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { PromotionCodeBadge, PromotionTypeBadge } from "@/features/promotions/components/promotion-badges"
import { PromotionForm } from "@/features/promotions/components/promotion-form"
import { PromotionLoadError, PromotionLoading } from "@/features/promotions/components/promotion-load-state"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { promotionService } from "@/services/promotion.service"

export default function PromotionEditPage() {
  const { promotionId } = useParams()
  const navigate = useNavigate()
  const listHref = useListReturnHref("/promotions")
  const id = Number(promotionId)

  const load = useCallback((signal: AbortSignal) => promotionService.get(id, signal), [id])
  const { status, data: promotion, error, reload } = useApiResource(load)

  if (status === "loading") {
    return <PromotionLoading />
  }

  if (status === "error" || !promotion) {
    return <PromotionLoadError error={error} listHref={listHref} onRetry={() => void reload().catch(() => undefined)} />
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promosi"
        title="Edit Promosi"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{promotion.name}</span>
            <PromotionCodeBadge code={promotion.code} />
            <PromotionTypeBadge type={promotion.promotion_type} />
          </span>
        }
        actions={<BackToListButton href={listHref} />}
      />

      {promotion.usage_count > 0 && (
        <p role="status" className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Promosi ini sudah dipakai {promotion.usage_count} kali. Perubahan hanya berlaku untuk transaksi berikutnya; transaksi lama tetap tercatat seperti semula.
        </p>
      )}

      <PromotionForm key={promotion.id} promotion={promotion} cancelHref={listHref} onSaved={(saved) => navigate(listHref, { state: { highlightId: saved.id } })} />
    </div>
  )
}

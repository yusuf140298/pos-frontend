import { useNavigate } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { PromotionForm } from "@/features/promotions/components/promotion-form"
import { useListReturnHref } from "@/hooks/use-list-return-href"

export default function PromotionCreatePage() {
  const navigate = useNavigate()
  const listHref = useListReturnHref("/promotions")

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promosi"
        title="Buat Promosi"
        description="Pilih jenis promosi, atur potongan dan menunya, lalu tentukan periode berlakunya."
        actions={<BackToListButton href={listHref} />}
      />

      <PromotionForm promotion={null} cancelHref={listHref} onSaved={(promotion) => navigate(listHref, { state: { highlightId: promotion.id } })} />
    </div>
  )
}

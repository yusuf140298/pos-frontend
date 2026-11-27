import { useLocation, useNavigate } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { MenuForm } from "@/features/menus/components/menu-form"
import { useListReturnHref } from "@/hooks/use-list-return-href"

export default function MenuCreatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const listHref = useListReturnHref("/menus")
  const defaultCategoryId = Number(new URLSearchParams((location.state as { listSearch?: string } | null)?.listSearch ?? "").get("category")) || null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Menu"
        title="Tambah Menu"
        description="Lengkapi kategori, nama, harga jual, lalu pasang menu tambahan dan pendukung bila perlu."
        actions={<BackToListButton href={listHref} />}
      />

      <MenuForm menu={null} cancelHref={listHref} defaultCategoryId={defaultCategoryId} onSaved={(menu) => navigate(listHref, { state: { highlightId: menu.id } })} />
    </div>
  )
}

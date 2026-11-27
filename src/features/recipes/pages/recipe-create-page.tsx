import { useLocation, useNavigate } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { PageHeader } from "@/components/shared/page-header"
import { RecipeForm } from "@/features/recipes/components/recipe-form"
import { useListReturnHref } from "@/hooks/use-list-return-href"

interface CreateState {
  /** Pre-selected menu, e.g. from the menu cost page. */
  menu?: { id: number; code: string; name: string; price: number }
}

export default function RecipeCreatePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const listHref = useListReturnHref("/recipes")
  const initialMenu = (location.state as CreateState | null)?.menu ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resep & HPP"
        title="Tambah Resep"
        description="Pilih menu, isi bahan baku dan takarannya. Resep tersimpan sebagai draft sampai diaktifkan."
        actions={<BackToListButton href={listHref} />}
      />

      <RecipeForm recipe={null} initialMenu={initialMenu} cancelHref={listHref} onSaved={(recipe) => navigate(`/recipes/${recipe.id}`, { replace: true })} />
    </div>
  )
}

import { useCallback } from "react"
import { CircleAlert, RefreshCw, SearchX } from "lucide-react"
import { Link, useNavigate, useParams } from "react-router-dom"

import { BackToListButton } from "@/components/shared/back-to-list-button"
import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { MenuForm } from "@/features/menus/components/menu-form"
import { ActiveStatusBadge } from "@/features/simple-master-data/components/active-status-badge"
import { useApiResource } from "@/hooks/use-api-resource"
import { useListReturnHref } from "@/hooks/use-list-return-href"
import { menuService } from "@/services/menu.service"

export default function MenuEditPage() {
  const { menuId } = useParams()
  const navigate = useNavigate()
  const listHref = useListReturnHref("/menus")
  const id = Number(menuId)

  const loadMenu = useCallback((signal: AbortSignal) => menuService.get(id, signal), [id])
  const { status, data: menu, error, reload } = useApiResource(loadMenu)

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Memuat data menu">
        <div className="space-y-2">
          <Skeleton className="h-3 w-24 rounded" />
          <Skeleton className="h-8 w-56 rounded-lg" />
        </div>
        <div className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <Skeleton className="size-28 rounded-2xl" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-24 rounded-xl sm:col-span-2" />
          </div>
        </div>
      </div>
    )
  }

  if (status === "error" || !menu) {
    const isNotFound = error?.status === 404

    return (
      <div className="rounded-2xl border border-border bg-card">
        <EmptyState
          icon={isNotFound ? SearchX : CircleAlert}
          title={isNotFound ? "Menu tidak ditemukan" : "Data menu tidak dapat dimuat"}
          description={isNotFound ? "Menu ini tidak ada atau sudah dihapus." : error?.message}
          action={
            isNotFound ? (
              <Button asChild variant="outline" className="h-10 rounded-xl px-4">
                <Link to={listHref}>Kembali ke daftar menu</Link>
              </Button>
            ) : (
              <Button variant="outline" className="h-10 gap-2 rounded-xl px-4" onClick={() => void reload().catch(() => undefined)}>
                <RefreshCw className="size-4" aria-hidden="true" />
                Coba lagi
              </Button>
            )
          }
          className="py-20"
        />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Master Menu"
        title="Edit Menu"
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{menu.name}</span>
            <span className="font-mono text-xs">{menu.code}</span>
            <ActiveStatusBadge status={menu.is_active ? "active" : "inactive"} />
          </span>
        }
        actions={<BackToListButton href={listHref} />}
      />

      <MenuForm key={menu.id} menu={menu} cancelHref={listHref} onSaved={(saved) => navigate(listHref, { state: { highlightId: saved.id } })} />
    </div>
  )
}

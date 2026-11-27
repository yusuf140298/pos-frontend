import { Construction, type LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/shared/empty-state"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DEFAULT_AUTHENTICATED_PATH } from "@/config/app"

interface ModulePlaceholderProps {
  title: string
  description: string
  icon: LucideIcon
  section?: string
}

/**
 * Temporary page for modules that exist in the navigation but are not implemented yet.
 */
export function ModulePlaceholder({ title, description, icon: Icon, section }: ModulePlaceholderProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={section}
        title={title}
        description={description}
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-soft bg-brand-light px-3 py-1 text-xs font-medium text-brand-dark">
            <Construction className="size-3.5" aria-hidden="true" />
            Dalam pengembangan
          </span>
        }
      />

      <div className="rounded-2xl border border-dashed border-stone-300 bg-card">
        <EmptyState
          icon={Icon}
          title="Modul belum diimplementasikan"
          description={`Halaman ${title} sudah terdaftar di navigasi, tetapi fitur dan integrasi API-nya belum tersedia pada tahap ini.`}
          action={
            <Button asChild variant="outline" className="h-10 rounded-xl px-4">
              <Link to={DEFAULT_AUTHENTICATED_PATH}>Kembali ke Dashboard</Link>
            </Button>
          }
          className="py-20"
        />
      </div>
    </div>
  )
}

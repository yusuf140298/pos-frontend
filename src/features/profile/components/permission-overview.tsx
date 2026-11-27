import { KeyRound } from "lucide-react"

import { ProfileCard } from "@/features/profile/components/profile-card"
import { groupPermissions } from "@/lib/permission-labels"

/** Effective permissions of the signed-in user, grouped per module. */
export function PermissionOverview({ permissions, className }: { permissions: string[] | undefined; className?: string }) {
  const groups = groupPermissions(permissions ?? [])

  return (
    <ProfileCard
      icon={KeyRound}
      title="Hak akses"
      description="Gabungan izin dari semua role Anda. Diatur oleh administrator."
      className={className}
    >
      {permissions === undefined ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">Daftar hak akses tidak tersedia.</p>
      ) : groups.length === 0 ? (
        <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
          Akun Anda belum memiliki hak akses khusus. Hubungi administrator jika membutuhkan akses ke modul tertentu.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {groups.map((group) => (
            <li key={group.module} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
              <p className="w-28 shrink-0 text-sm font-medium text-foreground">{group.label}</p>
              <ul aria-label={`Izin ${group.label}`} className="flex flex-wrap gap-1.5">
                {group.actions.map((action) => (
                  <li
                    key={action.name}
                    title={action.name}
                    className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 ring-1 ring-stone-200 ring-inset"
                  >
                    {action.label}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </ProfileCard>
  )
}

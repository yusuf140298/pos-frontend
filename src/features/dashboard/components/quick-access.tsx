import { ArrowUpRight, BriefcaseBusiness, ShieldCheck, UserCog, UserPlus, type LucideIcon } from "lucide-react"
import { Link } from "react-router-dom"

import { useAuth } from "@/features/auth/hooks/use-auth"

interface QuickAccessItem {
  title: string
  description: string
  href: string
  icon: LucideIcon
  permission: string
}

const quickAccessItems: QuickAccessItem[] = [
  {
    title: "Tambah Karyawan",
    description: "Daftarkan karyawan baru",
    href: "/employees/create",
    icon: UserPlus,
    permission: "employee.create",
  },
  {
    title: "Manajemen Akun",
    description: "Kelola akun pengguna",
    href: "/users",
    icon: UserCog,
    permission: "user.view",
  },
  {
    title: "Manajemen Role",
    description: "Atur role dan hak akses",
    href: "/roles",
    icon: ShieldCheck,
    permission: "role.view",
  },
  {
    title: "Manajemen Posisi",
    description: "Kelola struktur posisi",
    href: "/positions",
    icon: BriefcaseBusiness,
    permission: "position.view",
  },
]

export function QuickAccess() {
  const { can } = useAuth()
  const items = quickAccessItems.filter((item) => can(item.permission))

  return (
    <section aria-labelledby="quick-access-title" className="h-full rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="mb-5">
        <h2 id="quick-access-title" className="text-base font-semibold text-foreground">
          Akses Cepat
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">Pintasan ke modul yang sering digunakan.</p>
      </div>

      {items.length === 0 ? (
        <p className="rounded-xl bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          Tidak ada pintasan yang tersedia untuk akun Anda.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map(({ title, description, href, icon: Icon }) => (
            <li key={title}>
              <Link
                to={href}
                className="group flex items-center gap-4 rounded-xl border border-border p-4 transition-all outline-none hover:border-brand/40 hover:bg-brand-light/60 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand transition-colors group-hover:bg-brand group-hover:text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-foreground">{title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{description}</span>
                </span>
                <ArrowUpRight
                  className="size-4 shrink-0 text-stone-400 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

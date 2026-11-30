import { useCallback, useState } from "react"
import { BriefcaseBusiness, CalendarDays, ShieldCheck, UserCog, Users, type LucideIcon } from "lucide-react"

import { PosLaunchCard } from "@/features/dashboard/components/pos-launch-card"
import { FinanceOverview } from "@/features/finance/components/finance-overview"
import { RecentActivity } from "@/features/dashboard/components/recent-activity"
import { StatCard, type StatCardState } from "@/features/dashboard/components/stat-card"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
import { todayAsCalendarDate } from "@/lib/format"
import { masterDataService, type MasterDataResource } from "@/services/master-data.service"

interface StatisticDefinition {
  title: string
  description: string
  icon: LucideIcon
  resource: MasterDataResource
  /** Permission of the list endpoint; cards the user cannot load are not shown. */
  permission: string
}

const statistics: StatisticDefinition[] = [
  { title: "Total Karyawan", description: "Karyawan terdaftar", icon: Users, resource: "employees", permission: "employee.view" },
  { title: "Total User", description: "Akun pengguna", icon: UserCog, resource: "users", permission: "user.view" },
  { title: "Total Role", description: "Role hak akses", icon: ShieldCheck, resource: "roles", permission: "role.view" },
  { title: "Total Posisi", description: "Posisi organisasi", icon: BriefcaseBusiness, resource: "positions", permission: "position.view" },
]

/** One statistic card that loads its own total, so a failing endpoint only affects its card. */
function DashboardStatistic({ statistic }: { statistic: StatisticDefinition }) {
  const { resource } = statistic
  const loadTotal = useCallback((signal: AbortSignal) => masterDataService.countRecords(resource, signal), [resource])
  const { status, data, reload } = useApiResource(loadTotal)

  const state: StatCardState =
    status === "success" && data !== undefined
      ? { status: "success", value: data }
      : status === "error"
        ? { status: "error", onRetry: () => void reload().catch(() => undefined) }
        : { status: "loading" }

  return <StatCard icon={statistic.icon} title={statistic.title} description={statistic.description} state={state} />
}

const todayFormatter = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })

/** Today's date, top right of the dashboard. */
function TodayDate() {
  const [now] = useState(() => new Date())

  return (
    <p className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-sm font-medium text-muted-foreground">
      <CalendarDays className="size-4 text-brand" aria-hidden="true" />
      <time dateTime={todayAsCalendarDate()}>{todayFormatter.format(now)}</time>
    </p>
  )
}

/**
 * Dashboard: the date, the master data totals, the POS launcher, the finance overview and the
 * recent activity. Every section is shown only with its permission.
 */
export default function DashboardPage() {
  const { can } = useAuth()
  const visibleStatistics = statistics.filter((statistic) => can(statistic.permission))

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <h1 className="sr-only">Dashboard</h1>
        <TodayDate />
      </div>

      {visibleStatistics.length > 0 && (
        <section aria-labelledby="statistics-title">
          <h2 id="statistics-title" className="sr-only">
            Statistik
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {visibleStatistics.map((statistic) => (
              <DashboardStatistic key={statistic.resource} statistic={statistic} />
            ))}
          </div>
        </section>
      )}

      {can("pos.view") && <PosLaunchCard />}

      <FinanceOverview variant="dashboard" />

      <RecentActivity />
    </div>
  )
}

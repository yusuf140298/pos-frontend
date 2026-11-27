import { useCallback } from "react"
import { BriefcaseBusiness, ShieldCheck, UserCog, Users, type LucideIcon } from "lucide-react"

import { PosLaunchCard } from "@/features/dashboard/components/pos-launch-card"
import { FinanceOverview } from "@/features/finance/components/finance-overview"
import { QuickAccess } from "@/features/dashboard/components/quick-access"
import { RecentActivity } from "@/features/dashboard/components/recent-activity"
import { StatCard, type StatCardState } from "@/features/dashboard/components/stat-card"
import { WelcomeSection } from "@/features/dashboard/components/welcome-section"
import { useAuth } from "@/features/auth/hooks/use-auth"
import { useApiResource } from "@/hooks/use-api-resource"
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

export default function DashboardPage() {
  const { can } = useAuth()
  const visibleStatistics = statistics.filter((statistic) => can(statistic.permission))

  return (
    <div className="space-y-6">
      <WelcomeSection />

      {can("pos.view") && <PosLaunchCard />}

      <FinanceOverview variant="dashboard" />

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

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <QuickAccess />
        </div>
        <div className="lg:col-span-2">
          <RecentActivity />
        </div>
      </div>
    </div>
  )
}

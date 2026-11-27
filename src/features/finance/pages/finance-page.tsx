import { PageHeader } from "@/components/shared/page-header"
import { FinanceOverview } from "@/features/finance/components/finance-overview"

/** Financial summary page: figures, balances and charts from POSTED journals. */
export default function FinancePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Keuangan" title="Ringkasan Keuangan" description="Pendapatan, pengeluaran, laba, dan saldo kas dari pencatatan akuntansi (basis akrual)." />
      <FinanceOverview variant="page" />
    </div>
  )
}

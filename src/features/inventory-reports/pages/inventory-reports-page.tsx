import { useSearchParams } from "react-router-dom"

import { PageHeader } from "@/components/shared/page-header"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { StockReportPanel } from "@/features/inventory-reports/components/stock-report-panel"
import { ValuationPanel } from "@/features/inventory-reports/components/valuation-panel"
import { SummaryPanel } from "@/features/inventory-reports/components/summary-panel"
import { AdjustmentReportPanel, MovementReportPanel, StockInReportPanel, StockOutReportPanel } from "@/features/inventory-reports/components/transaction-report-panels"
import { isReportTab, reportTabs, type ReportTab } from "@/features/inventory-reports/config/report-tabs"
import { readDecimal } from "@/features/inventory-reports/lib/report-params"

const DEFAULT_TAB: ReportTab = "summary"

/** Query string of a tab; the low-stock threshold is shared by the summary and the stock report. */
function tabSearch(tab: string, threshold: string | null, params: Record<string, string> = {}): string {
  const next = new URLSearchParams()

  if (tab !== DEFAULT_TAB) {
    next.set("tab", tab)
  }

  if (threshold !== null && !("threshold" in params)) {
    next.set("threshold", threshold)
  }

  for (const [key, value] of Object.entries(params)) {
    next.set(key, value)
  }

  const query = next.toString()

  return query === "" ? "" : `?${query}`
}

/**
 * Inventory reports: a summary, the stock position, and the stock-in, stock-out, adjustment and
 * movement lines of a period. The tab and its filters live in the URL (?tab=&from=&to=&…),
 * so a filtered report can be bookmarked or shared. CSV export needs inventory_reports.export.
 */
export default function InventoryReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParameter = searchParams.get("tab")
  const tab: ReportTab = isReportTab(tabParameter) ? tabParameter : DEFAULT_TAB
  const threshold = readDecimal(searchParams.get("threshold"))

  const changeTab = (value: string) => {
    if (value !== tab) {
      setSearchParams(new URLSearchParams(tabSearch(value, threshold)))
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inventori"
        title="Laporan Inventori"
        description="Pantau nilai persediaan dan posisi stok, serta telusuri barang masuk, barang keluar, dan penyesuaian dalam periode tertentu."
      />

      <Tabs value={tab} onValueChange={changeTab} className="gap-5">
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
          <TabsList aria-label="Jenis laporan" className="inline-grid h-auto! w-max grid-cols-7 gap-1 rounded-xl border border-border bg-card p-1 shadow-soft">
            {reportTabs.map((definition) => {
              const Icon = definition.icon

              return (
                <TabsTrigger
                  key={definition.value}
                  value={definition.value}
                  className="h-9 w-full gap-2 rounded-lg px-3.5 text-muted-foreground data-active:bg-brand-light data-active:text-brand-dark data-active:shadow-none"
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {definition.label}
                </TabsTrigger>
              )
            })}
          </TabsList>
        </div>

        <TabsContent value="summary" className="animate-in fade-in-0 duration-200">
          <SummaryPanel
            threshold={threshold}
            onThresholdChange={(value) =>
              setSearchParams(
                (current) => {
                  const next = new URLSearchParams(current)

                  if (value === null) {
                    next.delete("threshold")
                  } else {
                    next.set("threshold", value)
                  }

                  return next
                },
                { replace: true },
              )
            }
            tabHref={(target, params) => tabSearch(target, threshold, params)}
          />
        </TabsContent>
        <TabsContent value="stock" className="animate-in fade-in-0 duration-200">
          <StockReportPanel />
        </TabsContent>
        <TabsContent value="valuation" className="animate-in fade-in-0 duration-200">
          <ValuationPanel />
        </TabsContent>
        <TabsContent value="stock-in" className="animate-in fade-in-0 duration-200">
          <StockInReportPanel />
        </TabsContent>
        <TabsContent value="stock-out" className="animate-in fade-in-0 duration-200">
          <StockOutReportPanel />
        </TabsContent>
        <TabsContent value="adjustment" className="animate-in fade-in-0 duration-200">
          <AdjustmentReportPanel />
        </TabsContent>
        <TabsContent value="movements" className="animate-in fade-in-0 duration-200">
          <MovementReportPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}

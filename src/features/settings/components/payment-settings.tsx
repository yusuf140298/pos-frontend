import { CircleAlert, ExternalLink, KeyRound, RefreshCw, ServerCog, Webhook, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { paymentMethods, paymentProviders, type PaymentProviderDefinition } from "@/features/settings/config/payment-providers"
import { useApiResource } from "@/hooks/use-api-resource"
import { cn } from "@/lib/utils"
import { paymentSettingsService } from "@/services/payment-settings.service"
import type { PaymentSettings as PaymentSettingsData } from "@/types/payment-settings"

type StatusTone = "success" | "warning" | "neutral" | "muted"

const toneClassNames: Record<StatusTone, string> = {
  success: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  warning: "bg-amber-50 text-amber-800 ring-amber-200",
  neutral: "bg-stone-100 text-stone-700 ring-stone-200",
  muted: "bg-stone-50 text-stone-500 ring-stone-200",
}

function StatusBadge({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium whitespace-nowrap ring-1 ring-inset", toneClassNames[tone])}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current opacity-70" />
      {children}
    </span>
  )
}

function SettingsCard({ icon: Icon, title, description, children }: { icon: LucideIcon; title: string; description: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

function providerStatus(provider: PaymentProviderDefinition, settings: PaymentSettingsData | null): { tone: StatusTone; label: string } {
  if (provider.availability === "planned") {
    return { tone: "muted", label: "Segera hadir" }
  }

  if (!settings || settings.provider !== provider.id) {
    return { tone: "warning", label: "Belum dikonfigurasi" }
  }

  return settings.is_configured ? { tone: "success", label: "Terhubung" } : { tone: "warning", label: "Belum dikonfigurasi" }
}

/** Notification URL to enter in the Midtrans dashboard, derived from the API base URL. */
const midtransWebhookUrl = `${String(import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "")}/v1/payments/webhook/midtrans`

/**
 * Read-only overview of the payment integration. Credentials (e.g. the Midtrans Server Key)
 * live in the backend environment and are never requested or shown here.
 */
export function PaymentSettings() {
  const { status, data, error, reload } = useApiResource(paymentSettingsService.getPaymentSettings)

  if (status === "loading") {
    return (
      <div className="space-y-6" aria-busy="true">
        <Skeleton className="h-56 rounded-2xl" />
        <Skeleton className="h-40 rounded-2xl" />
      </div>
    )
  }

  if (status === "error") {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border bg-card px-6 py-12 text-center">
        <CircleAlert className="size-8 text-red-500" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">Status pembayaran tidak dapat dimuat</p>
          <p className="mt-1 text-sm text-muted-foreground">{error?.message}</p>
        </div>
        <Button variant="outline" className="h-10 gap-2 rounded-xl" onClick={() => void reload().catch(() => undefined)}>
          <RefreshCw className="size-4" aria-hidden="true" />
          Coba lagi
        </Button>
      </div>
    )
  }

  const settings = data ?? null
  const environment = settings?.environment
  const isEndpointMissing = settings === null

  return (
    <div className="@container/payment min-w-0 space-y-6">
      {isEndpointMissing && (
        <p className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Status integrasi belum dapat dibaca karena backend belum menyediakan endpoint pengaturan pembayaran. Status di bawah
          ditampilkan sebagai &quot;Belum dikonfigurasi&quot;.
        </p>
      )}

      <SettingsCard icon={ServerCog} title="Provider pembayaran" description="Payment gateway yang memproses pembayaran non-tunai.">
        <ul className="space-y-3">
          {paymentProviders.map((provider) => {
            const providerState = providerStatus(provider, settings)
            const isActive = settings?.provider === provider.id

            return (
              <li
                key={provider.id}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4 @lg/payment:flex-row @lg/payment:items-center",
                  isActive ? "border-brand/40 bg-brand-light/50" : "border-border",
                  provider.availability === "planned" && "opacity-75",
                )}
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-sm font-bold text-white">
                  {provider.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
                    {provider.name}
                    {isActive && <span className="rounded-md bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">Aktif</span>}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{provider.description}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge tone={providerState.tone}>{providerState.label}</StatusBadge>
                  <a
                    href={provider.documentationUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-md text-muted-foreground transition-colors outline-none hover:text-brand-dark focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label={`Dokumentasi ${provider.name}`}
                  >
                    <ExternalLink className="size-4" aria-hidden="true" />
                  </a>
                </div>
              </li>
            )
          })}
        </ul>

        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-border pt-5 @lg/payment:grid-cols-2">
          <div>
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Environment</dt>
            <dd className="mt-1.5">
              {environment === "production" ? (
                <StatusBadge tone="success">Production</StatusBadge>
              ) : environment === "sandbox" ? (
                <StatusBadge tone="warning">Sandbox (uji coba)</StatusBadge>
              ) : (
                <StatusBadge tone="neutral">Belum diketahui</StatusBadge>
              )}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              <Webhook className="size-3.5" aria-hidden="true" />
              Notification URL Midtrans
            </dt>
            <dd className="mt-1.5 truncate rounded-lg bg-muted px-2.5 py-1.5 font-mono text-xs text-foreground" title={midtransWebhookUrl}>
              {midtransWebhookUrl}
            </dd>
          </div>
        </dl>
      </SettingsCard>

      <SettingsCard icon={paymentMethods.qris.icon} title="Metode pembayaran" description="Metode yang dapat digunakan kasir saat transaksi.">
        <ul className="divide-y divide-border rounded-xl border border-border">
          {Object.values(paymentMethods).map((method) => {
            const methodState = settings?.methods.find((item) => item.method === method.id)
            const MethodIcon = method.icon

            return (
              <li key={method.id} className="flex flex-col gap-3 p-4 @lg/payment:flex-row @lg/payment:items-center">
                <MethodIcon className="size-6 shrink-0 text-brand" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">{method.name}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{method.description}</p>
                </div>
                {methodState === undefined || !settings?.is_configured ? (
                  <StatusBadge tone="warning">Belum dikonfigurasi</StatusBadge>
                ) : methodState.enabled ? (
                  <StatusBadge tone="success">Aktif</StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">Nonaktif</StatusBadge>
                )}
              </li>
            )
          })}
        </ul>
      </SettingsCard>

      <div className="flex gap-3 rounded-2xl border border-border bg-stone-50 px-5 py-4">
        <KeyRound className="mt-0.5 size-5 shrink-0 text-stone-500" aria-hidden="true" />
        <div className="text-sm">
          <p className="font-semibold text-foreground">Credential dikelola di server</p>
          <p className="mt-1 text-muted-foreground">
            Server Key dan Client Key payment gateway disimpan di konfigurasi backend (file <code className="rounded bg-stone-200/70 px-1 py-0.5 text-xs">.env</code>) dan tidak
            pernah dikirim ke browser. Perubahan credential dilakukan oleh administrator server.
          </p>
        </div>
      </div>
    </div>
  )
}

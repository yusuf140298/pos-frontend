import { useState } from "react"
import { BriefcaseBusiness, CalendarDays, IdCard, ShieldCheck } from "lucide-react"

import { useAuth } from "@/features/auth/hooks/use-auth"

/** Indonesian time-of-day greeting: pagi, siang, sore, malam. */
function greetingFor(hour: number): string {
  if (hour >= 4 && hour < 11) {
    return "Selamat pagi"
  }

  if (hour >= 11 && hour < 15) {
    return "Selamat siang"
  }

  if (hour >= 15 && hour < 18) {
    return "Selamat sore"
  }

  return "Selamat malam"
}

const todayFormatter = new Intl.DateTimeFormat("id-ID", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
})

export function WelcomeSection() {
  const { user } = useAuth()
  const [now] = useState(() => new Date())

  const details = [
    { icon: ShieldCheck, label: "Role", value: user?.roles?.length ? user.roles.join(", ") : null },
    { icon: BriefcaseBusiness, label: "Posisi", value: user?.employee?.position?.name ?? null },
    { icon: IdCard, label: "Jabatan", value: user?.employee?.job_title?.name ?? null },
  ].filter((detail): detail is { icon: typeof ShieldCheck; label: string; value: string } => Boolean(detail.value))

  return (
    <section className="relative isolate overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-soft sm:p-8">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -top-24 -right-16 size-72 rounded-full bg-brand-soft/80 blur-3xl" />
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[linear-gradient(to_right,rgb(23_23_23/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(23_23_23/0.04)_1px,transparent_1px)] mask-[linear-gradient(to_left,black,transparent)] bg-size-[32px_32px]" />
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2">
          <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <CalendarDays className="size-3.5 text-brand" aria-hidden="true" />
            {todayFormatter.format(now)}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-balance text-foreground sm:text-3xl">
            {greetingFor(now.getHours())}, <span className="text-brand">{user?.name}</span>
          </h1>
          <p className="text-sm text-muted-foreground sm:text-[15px]">Berikut ringkasan sistem Anda hari ini.</p>
        </div>

        {details.length > 0 && (
          <dl className="flex flex-wrap gap-2">
            {details.map(({ icon: Icon, label, value }) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-xl border border-border bg-background/80 px-3 py-2 backdrop-blur-sm"
              >
                <Icon className="size-4 text-brand" aria-hidden="true" />
                <dt className="sr-only">{label}</dt>
                <dd className="max-w-56 truncate text-[13px] font-medium text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}

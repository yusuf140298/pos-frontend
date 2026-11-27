import { ArrowUpRight, BarChart3, Boxes, ShieldCheck, TrendingUp, Users } from "lucide-react"

import { AppLogo } from "@/components/shared/app-logo"
import { COPYRIGHT_YEAR } from "@/config/app"
import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"

const highlights = [
  { icon: Users, label: "Kelola karyawan & tim" },
  { icon: Boxes, label: "Operasional dalam satu aplikasi" },
  { icon: ShieldCheck, label: "Hak akses berbasis role" },
] as const

/**
 * Left-hand branding panel for authentication pages.
 * The dashboard illustration renders from lg up; tablets get a lighter feature list instead.
 */
export function LoginBranding() {
  const { name } = useStoreBranding()

  return (
    <div className="relative isolate flex h-full flex-col overflow-hidden rounded-[28px] bg-[#1c1917] p-8 text-white lg:p-12">
      <BrandingBackdrop />

      <AppLogo className="[&>span:last-child]:text-white" />

      {/* Decorative preview with sample figures: hidden from assistive technology. */}
      <div aria-hidden="true" className="relative hidden flex-1 items-center justify-center py-10 lg:flex">
        <DashboardIllustration />
      </div>

      <div className="mt-auto space-y-5 lg:mt-0">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-orange-200 backdrop-blur-sm">
          <span className="size-1.5 rounded-full bg-brand" />
          Platform kasir & manajemen bisnis
        </span>
        <h2 className="max-w-md text-3xl leading-[1.15] font-semibold tracking-tight text-balance xl:text-4xl">
          Kelola bisnis Anda <span className="text-brand">lebih cerdas.</span>
        </h2>
        <p className="max-w-md text-[15px] leading-relaxed text-stone-400">
          Satu platform terintegrasi untuk transaksi, tim, dan performa bisnis Anda.
        </p>

        <ul className="space-y-3 pt-2 lg:hidden">
          {highlights.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3 text-sm text-stone-300">
              <span className="flex size-8 items-center justify-center rounded-lg bg-brand/15 text-brand">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-10 text-xs text-stone-500">
        © {COPYRIGHT_YEAR} {name}. Hak cipta dilindungi.
      </p>
    </div>
  )
}

function BrandingBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {/* Subtle grid, faded towards the edges */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.05)_1px,transparent_1px)] mask-[radial-gradient(ellipse_70%_60%_at_50%_40%,black,transparent)] bg-size-[44px_44px]" />
      {/* Soft orange glows */}
      <div className="absolute -top-32 -right-24 size-[420px] rounded-full bg-brand/30 blur-[110px]" />
      <div className="absolute -bottom-40 -left-32 size-[360px] rounded-full bg-brand-dark/25 blur-[120px]" />
      {/* Abstract ring */}
      <div className="absolute top-1/3 -left-24 size-72 rounded-full border border-white/5" />
      <div className="absolute top-1/3 -left-12 size-48 rounded-full border border-brand/10" />
    </div>
  )
}

const chartBars = [38, 52, 44, 66, 58, 74, 88]

function DashboardIllustration() {
  return (
    <div className="relative w-full max-w-[440px]">
      {/* Main dashboard card */}
      <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-5 shadow-2xl shadow-black/40 backdrop-blur-xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-stone-400">Ringkasan penjualan</p>
            <p className="mt-1.5 text-2xl font-semibold tracking-tight">Rp 84,3 jt</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
            <TrendingUp className="size-3" aria-hidden="true" />
            18.2%
          </span>
        </div>

        <svg viewBox="0 0 320 110" className="mt-5 h-28 w-full" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="branding-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#F97316" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[22, 55, 88].map((y) => (
            <line key={y} x1="0" x2="320" y1={y} y2={y} stroke="white" strokeOpacity="0.06" />
          ))}
          <path
            d="M0 86 C 30 80, 45 62, 75 66 S 120 84, 150 60 S 200 30, 230 42 S 280 20, 320 12 L 320 110 L 0 110 Z"
            fill="url(#branding-area)"
          />
          <path
            d="M0 86 C 30 80, 45 62, 75 66 S 120 84, 150 60 S 200 30, 230 42 S 280 20, 320 12"
            stroke="#F97316"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="230" cy="42" r="4.5" fill="#1c1917" stroke="#F97316" strokeWidth="2.5" />
        </svg>

        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
          {[
            { label: "Transaksi", value: "1.284" },
            { label: "Karyawan", value: "48" },
            { label: "Cabang", value: "6" },
          ].map((stat) => (
            <div key={stat.label}>
              <p className="text-[11px] text-stone-400">{stat.label}</p>
              <p className="mt-0.5 text-sm font-semibold">{stat.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Floating card: weekly performance */}
      <div className="absolute -top-8 -right-6 w-40 rounded-xl border border-white/10 bg-[#292524]/80 p-3.5 shadow-xl shadow-black/30 backdrop-blur-md xl:-right-10">
        <div className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center rounded-md bg-brand/15 text-brand">
            <BarChart3 className="size-3.5" aria-hidden="true" />
          </span>
          <p className="text-[11px] font-medium text-stone-300">Minggu ini</p>
        </div>
        <div className="mt-3 flex h-10 items-end gap-1.5" aria-hidden="true">
          {chartBars.map((height, index) => (
            <span
              key={index}
              style={{ height: `${height}%` }}
              className={index === chartBars.length - 1 ? "flex-1 rounded-sm bg-brand" : "flex-1 rounded-sm bg-white/15"}
            />
          ))}
        </div>
      </div>

      {/* Floating card: team activity */}
      <div className="absolute -bottom-9 -left-6 flex items-center gap-3 rounded-xl border border-white/10 bg-[#292524]/80 py-3 pr-4 pl-3 shadow-xl shadow-black/30 backdrop-blur-md xl:-left-10">
        <div className="flex -space-x-2" aria-hidden="true">
          {["bg-orange-300", "bg-amber-200", "bg-stone-300"].map((color) => (
            <span key={color} className={`size-7 rounded-full border-2 border-[#292524] ${color}`} />
          ))}
        </div>
        <div>
          <p className="text-xs font-semibold">12 kasir aktif</p>
          <p className="flex items-center gap-0.5 text-[11px] text-stone-400">
            Sedang bertugas <ArrowUpRight className="size-3 text-brand" aria-hidden="true" />
          </p>
        </div>
      </div>
    </div>
  )
}

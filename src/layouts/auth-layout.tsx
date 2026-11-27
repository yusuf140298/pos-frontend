import type { ReactNode } from "react"

import { AppLogo } from "@/components/shared/app-logo"
import { COPYRIGHT_YEAR } from "@/config/app"
import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"

interface AuthLayoutProps {
  /** Visual panel shown beside the form from the md breakpoint up. */
  aside: ReactNode
  children: ReactNode
}

/**
 * Split-screen authentication shell.
 *
 * - Mobile (< md): single column, compact brand header, form takes the full width.
 * - Tablet (md): narrower branding panel (5/12) beside the form (7/12).
 * - Desktop (lg+): 50 / 50 split.
 */
export function AuthLayout({ aside, children }: AuthLayoutProps) {
  const { name } = useStoreBranding()

  return (
    <div className="grid min-h-svh bg-background md:grid-cols-12">
      <aside className="relative hidden md:col-span-5 md:block lg:col-span-6">
        <div className="sticky top-0 h-svh p-3">{aside}</div>
      </aside>

      <main className="relative flex min-h-svh flex-col overflow-hidden md:col-span-7 lg:col-span-6">
        {/* Mobile-only warm glow so the page does not feel empty without the branding panel */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-[radial-gradient(60%_100%_at_50%_0%,var(--brand-soft),transparent)] md:hidden"
        />

        <header className="relative flex items-center px-5 pt-6 sm:px-8 md:hidden">
          <AppLogo />
        </header>

        <div className="relative flex flex-1 items-center justify-center px-5 py-10 sm:px-8 md:px-10 lg:px-16">
          <div className="w-full max-w-[400px]">{children}</div>
        </div>

        <footer className="relative px-5 pb-6 text-center text-xs text-muted-foreground sm:px-8 md:hidden">
          © {COPYRIGHT_YEAR} {name}. Hak cipta dilindungi.
        </footer>
      </main>
    </div>
  )
}

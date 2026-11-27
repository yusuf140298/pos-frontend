import { useState } from "react"

import { useStoreBranding } from "@/features/store-branding/hooks/use-store-branding"
import { cn } from "@/lib/utils"

interface AppLogoMarkProps {
  className?: string
}

/**
 * Brand mark: the store logo from the store settings when one is uploaded, otherwise the
 * default orange tile with three ascending bars (also used if the logo cannot be loaded).
 */
export function AppLogoMark({ className }: AppLogoMarkProps) {
  const { logoUrl } = useStoreBranding()
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (logoUrl && failedUrl !== logoUrl) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-card shadow-soft ring-1 ring-border",
          className,
        )}
      >
        <img src={logoUrl} alt="" className="size-full object-contain p-0.5" onError={() => setFailedUrl(logoUrl)} />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-brand to-brand-dark text-white shadow-brand ring-1 ring-white/20 ring-inset",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" fill="none" className="size-[55%]">
        <rect x="4" y="12" width="4" height="8" rx="1.5" fill="currentColor" fillOpacity="0.55" />
        <rect x="10" y="8" width="4" height="12" rx="1.5" fill="currentColor" fillOpacity="0.8" />
        <rect x="16" y="4" width="4" height="16" rx="1.5" fill="currentColor" />
      </svg>
    </span>
  )
}

interface AppLogoProps {
  className?: string
  markClassName?: string
  showName?: boolean
}

export function AppLogo({ className, markClassName, showName = true }: AppLogoProps) {
  const { name } = useStoreBranding()

  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2.5", className)}>
      <AppLogoMark className={markClassName} />
      {showName ? (
        <span className="truncate text-[15px] font-semibold tracking-tight text-foreground">{name}</span>
      ) : (
        <span className="sr-only">{name}</span>
      )}
    </span>
  )
}

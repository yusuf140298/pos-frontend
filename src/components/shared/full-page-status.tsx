import type { ReactNode } from "react"
import { Loader2 } from "lucide-react"

import { AppLogoMark } from "@/components/shared/app-logo"

interface FullPageStatusProps {
  title?: string
  description?: string
  action?: ReactNode
  isLoading?: boolean
}

/**
 * Centered full-screen status used while the session is verified or when it cannot be.
 */
export function FullPageStatus({ title, description, action, isLoading = false }: FullPageStatusProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={isLoading}
      className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-6 text-center"
    >
      <div className="relative">
        <span aria-hidden="true" className="absolute inset-0 -z-10 animate-pulse rounded-2xl bg-brand/25 blur-xl" />
        <AppLogoMark className="size-12 rounded-2xl" />
      </div>

      <div className="max-w-sm space-y-1.5">
        {title && <p className="text-base font-semibold text-foreground">{title}</p>}
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      {isLoading && <Loader2 aria-hidden="true" className="size-5 animate-spin text-brand" />}
      {action}
    </div>
  )
}

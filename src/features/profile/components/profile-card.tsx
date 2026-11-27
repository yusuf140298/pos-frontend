import { useEffect, useState, type ReactNode } from "react"
import { Check, Copy, type LucideIcon } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"

interface ProfileCardProps {
  icon: LucideIcon
  title: string
  description?: string
  children: ReactNode
  className?: string
}

/** Titled card used for each group of profile information. */
export function ProfileCard({ icon: Icon, title, description, children, className }: ProfileCardProps) {
  const titleId = `profile-${title.toLowerCase().replace(/\W+/g, "-")}`

  return (
    <section aria-labelledby={titleId} className={cn("rounded-2xl border border-border bg-card p-5 sm:p-6", className)}>
      <div className="mb-5 flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand ring-1 ring-brand-soft ring-inset">
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-[15px] font-semibold text-foreground">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}

export interface DetailItem {
  label: string
  value: ReactNode
  /** Plain text offered by a copy button next to the value. */
  copyValue?: string | null
  /** Spans both columns on wider screens (e.g. an address). */
  isWide?: boolean
}

/** Label / value pairs; empty values show a muted dash instead of disappearing. */
export function DetailList({ items }: { items: DetailItem[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
      {items.map(({ label, value, copyValue, isWide }) => {
        const isEmpty = value === null || value === undefined || value === ""

        return (
          <div key={label} className={cn("min-w-0", isWide && "sm:col-span-2")}>
            <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
            <dd className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-foreground">
              {isEmpty ? (
                <span className="text-muted-foreground">—</span>
              ) : (
                <span className="min-w-0 break-words">{value}</span>
              )}
              {!isEmpty && copyValue && <CopyButton value={copyValue} label={label} />}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** Copies a value and confirms with a check mark for a moment. */
function CopyButton({ value, label }: { value: string; label: string }) {
  const [isCopied, setIsCopied] = useState(false)

  useEffect(() => {
    if (!isCopied) {
      return
    }

    const timeout = window.setTimeout(() => setIsCopied(false), 1500)

    return () => window.clearTimeout(timeout)
  }, [isCopied])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setIsCopied(true)
    } catch {
      toast.error("Gagal menyalin", { id: "profile-copy", description: "Browser tidak mengizinkan akses clipboard." })
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={isCopied ? `${label} disalin` : `Salin ${label.toLowerCase()}`}
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isCopied ? "text-emerald-600" : "text-stone-400 hover:bg-stone-100 hover:text-foreground",
      )}
    >
      {isCopied ? (
        <Check className="size-3.5 animate-in zoom-in-50 duration-150" aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" aria-hidden="true" />
      )}
    </button>
  )
}

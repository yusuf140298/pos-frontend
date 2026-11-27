import { useState, type ComponentProps } from "react"
import { Eye, EyeOff, LockKeyhole } from "lucide-react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

type PasswordInputProps = Omit<ComponentProps<typeof Input>, "type">

/**
 * Password field with a leading lock icon and a keyboard-accessible visibility toggle.
 */
export function PasswordInput({ className, disabled, ...props }: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false)
  const VisibilityIcon = isVisible ? EyeOff : Eye

  return (
    <div className="group/password relative">
      <LockKeyhole
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground transition-colors group-focus-within/password:text-brand"
      />
      <Input
        type={isVisible ? "text" : "password"}
        autoComplete="current-password"
        disabled={disabled}
        className={cn("pr-11 pl-10.5", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setIsVisible((current) => !current)}
        disabled={disabled}
        aria-label={isVisible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        aria-pressed={isVisible}
        className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:bg-brand-light hover:text-brand-dark focus-visible:bg-brand-light focus-visible:text-brand-dark focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
      >
        <VisibilityIcon className="size-[18px]" aria-hidden="true" />
      </button>
    </div>
  )
}

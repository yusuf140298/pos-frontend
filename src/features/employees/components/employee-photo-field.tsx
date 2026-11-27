import { UserRound } from "lucide-react"

import { ImagePickerField } from "@/components/shared/image-picker-field"
import type { ImageDraft } from "@/hooks/use-image-draft"

interface EmployeePhotoFieldProps {
  draft: ImageDraft
  previewUrl: string | null
  hasServerPhoto: boolean
  /** Used for the initials placeholder. */
  fullName: string
  onSelectFile: (file: File) => void
  onRemove: () => void
  onUndo: () => void
  disabled?: boolean
  error?: string | null
}

function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

/** Employee photo picker: the shared image picker with the employee's initials as placeholder. */
export function EmployeePhotoField({ hasServerPhoto, fullName, ...props }: EmployeePhotoFieldProps) {
  const initials = initialsOf(fullName)

  return (
    <ImagePickerField
      {...props}
      hasServerImage={hasServerPhoto}
      labels={{ noun: "foto", owner: "karyawan" }}
      placeholder={
        initials ? (
          <span className="text-3xl font-semibold text-brand-dark/70">{initials}</span>
        ) : (
          <UserRound className="size-10 text-stone-300" aria-hidden="true" />
        )
      }
    />
  )
}

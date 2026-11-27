import { useId, useRef, useState, type DragEvent, type ReactNode } from "react"
import { Camera, ImageOff, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { ImageDraft } from "@/hooks/use-image-draft"
import { formatFileSize, IMAGE_ACCEPT_ATTRIBUTE, validateImageFile } from "@/lib/image-file"
import { cn } from "@/lib/utils"

interface ImagePickerFieldProps {
  draft: ImageDraft
  /** What to display: the local preview, the saved image, or nothing. */
  previewUrl: string | null
  hasServerImage: boolean
  /** Shown in the tile when there is no image (e.g. initials or an icon). */
  placeholder: ReactNode
  /** Wording, e.g. { noun: "foto", owner: "karyawan" } → "Unggah foto", "Pratinjau foto karyawan". */
  labels: { noun: string; owner: string }
  onSelectFile: (file: File) => void
  onRemove: () => void
  onUndo: () => void
  disabled?: boolean
  /** Validation message from the server for the image field. */
  error?: string | null
}

function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase("id-ID") + text.slice(1)
}

/**
 * Chooses an image locally (click or drop) with a square preview tile. Nothing is uploaded
 * until the surrounding form is saved; the change can be undone before that.
 */
export function ImagePickerField({
  draft,
  previewUrl,
  hasServerImage,
  placeholder,
  labels,
  onSelectFile,
  onRemove,
  onUndo,
  disabled = false,
  error = null,
}: ImagePickerFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const hintId = useId()
  const errorId = useId()

  const openPicker = () => {
    if (!disabled) {
      inputRef.current?.click()
    }
  }

  const acceptFiles = (files: FileList | null) => {
    const file = files?.[0]

    if (!file) {
      return
    }

    const validationError = validateImageFile(file)

    if (validationError) {
      toast.error(`${capitalize(labels.noun)} tidak dapat digunakan`, { id: "image-picker-invalid", description: validationError })

      return
    }

    onSelectFile(file)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)

    if (!disabled) {
      acceptFiles(event.dataTransfer.files)
    }
  }

  const statusText =
    draft.kind === "replace"
      ? `${draft.file.name} · ${formatFileSize(draft.file.size)} · diunggah saat disimpan`
      : draft.kind === "remove"
        ? `${capitalize(labels.noun)} akan dihapus saat perubahan disimpan.`
        : null

  return (
    <div
      className="flex flex-col items-start gap-5 sm:flex-row sm:items-center"
      onDragOver={(event) => {
        event.preventDefault()

        if (!disabled) {
          setIsDragging(true)
        }
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setIsDragging(false)
        }
      }}
      onDrop={handleDrop}
    >
      <button
        type="button"
        onClick={openPicker}
        disabled={disabled}
        aria-label={previewUrl ? `Ganti ${labels.noun} ${labels.owner}` : `Unggah ${labels.noun} ${labels.owner}`}
        aria-describedby={hintId}
        className={cn(
          "group/photo relative flex size-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-stone-50 transition-all outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
          isDragging ? "scale-[1.03] border-brand border-dashed bg-brand-light" : "border-border",
          draft.kind === "replace" && "border-brand ring-4 ring-brand/15",
          draft.kind === "remove" && "border-red-300 ring-4 ring-red-100",
          !disabled && "cursor-pointer hover:border-brand/50",
        )}
      >
        {previewUrl ? (
          <ImagePreview key={previewUrl} src={previewUrl} alt={`Pratinjau ${labels.noun} ${labels.owner}`} />
        ) : (
          placeholder
        )}
        {!disabled && (
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center bg-stone-950/45 text-white opacity-0 transition-opacity duration-200 group-hover/photo:opacity-100 group-focus-visible/photo:opacity-100"
          >
            <Camera className="size-6" />
          </span>
        )}
      </button>

      <div className="min-w-0 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={openPicker} disabled={disabled} className="h-9 gap-2 rounded-lg px-3">
            <Camera className="size-4" aria-hidden="true" />
            {previewUrl ? `Ganti ${labels.noun}` : `Unggah ${labels.noun}`}
          </Button>
          {draft.kind === "unchanged" && hasServerImage && (
            <Button
              type="button"
              variant="ghost"
              onClick={onRemove}
              disabled={disabled}
              className="h-9 gap-2 rounded-lg px-3 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Hapus {labels.noun}
            </Button>
          )}
          {draft.kind !== "unchanged" && (
            <Button type="button" variant="ghost" onClick={onUndo} disabled={disabled} className="h-9 gap-2 rounded-lg px-3 animate-in fade-in-0 duration-150">
              <Undo2 className="size-4" aria-hidden="true" />
              Batalkan
            </Button>
          )}
        </div>
        <p id={hintId} className="text-xs text-muted-foreground">
          PNG, JPG, JPEG, atau WEBP · maksimal 2 MB. Bisa juga diseret ke kotak {labels.noun}.
        </p>
        {statusText && (
          <p
            aria-live="polite"
            className={cn(
              "max-w-md truncate text-xs font-medium animate-in fade-in-0 duration-200",
              draft.kind === "remove" ? "text-red-700" : "text-brand-dark",
            )}
          >
            {statusText}
          </p>
        )}
        {error && (
          <p id={errorId} role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_ACCEPT_ATTRIBUTE}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onChange={(event) => {
          acceptFiles(event.target.files)
          event.target.value = ""
        }}
      />
    </div>
  )
}

/** Falls back to an icon when the chosen file cannot be decoded as an image. */
function ImagePreview({ src, alt }: { src: string; alt: string }) {
  const [hasFailed, setHasFailed] = useState(false)

  if (hasFailed) {
    return <ImageOff className="size-8 text-stone-300" aria-hidden="true" />
  }

  return <img src={src} alt={alt} className="size-full object-cover" onError={() => setHasFailed(true)} />
}

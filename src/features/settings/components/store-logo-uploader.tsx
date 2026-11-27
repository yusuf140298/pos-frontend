import { useId, useRef, useState, type DragEvent, type KeyboardEvent } from "react"
import { ImageOff, ImagePlus, RefreshCw, Store, Trash2, Undo2, UploadCloud } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { ImageDraft } from "@/hooks/use-image-draft"
import { formatFileSize, IMAGE_ACCEPT_ATTRIBUTE, validateImageFile } from "@/lib/image-file"
import { cn } from "@/lib/utils"

interface StoreLogoUploaderProps {
  /** Logo currently saved on the backend. */
  serverLogoUrl: string | null
  draft: ImageDraft
  /** What to display: the local preview, the server logo, or nothing. */
  previewUrl: string | null
  onSelectFile: (file: File) => void
  onRemove: () => void
  onUndo: () => void
  disabled?: boolean
}

/**
 * Chooses a logo locally. It never talks to the API: the chosen file (or the removal)
 * is only applied when the settings form is saved.
 */
export function StoreLogoUploader({
  serverLogoUrl,
  draft,
  previewUrl,
  onSelectFile,
  onRemove,
  onUndo,
  disabled = false,
}: StoreLogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const hintId = useId()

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

    if (files.length > 1) {
      toast.info("Hanya satu file yang digunakan.", { id: "logo-multiple" })
    }

    const error = validateImageFile(file)

    if (error) {
      toast.error("Logo tidak dapat digunakan", { id: "logo-invalid", description: error })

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

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()

    if (!disabled) {
      event.dataTransfer.dropEffect = "copy"
      setIsDragging(true)
    }
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      openPicker()
    }
  }

  return (
    <div className="@container/logo min-w-0 space-y-4">
      <div className="flex flex-col gap-4 @md/logo:flex-row @md/logo:items-stretch">
        {/* Preview: the status sits below the tile so it never covers the logo. */}
        <figure className="flex shrink-0 flex-col items-center gap-2 self-center @md/logo:self-auto">
          <div
            className={cn(
              "flex size-32 items-center justify-center overflow-hidden rounded-2xl border bg-[repeating-conic-gradient(#f5f5f4_0%_25%,#ffffff_0%_50%)] bg-size-[16px_16px] transition-shadow",
              draft.kind === "replace" && "border-brand ring-4 ring-brand/15",
              draft.kind === "remove" && "border-red-300 ring-4 ring-red-100",
              draft.kind === "unchanged" && "border-border",
            )}
          >
            {previewUrl ? (
              // Keyed by URL so the error state resets for every new image.
              <LogoPreviewImage key={previewUrl} src={previewUrl} />
            ) : (
              <Store className="size-10 text-stone-300" aria-hidden="true" />
            )}
          </div>
          <LogoPreviewCaption draft={draft} hasServerLogo={serverLogoUrl !== null} />
        </figure>

        {/* Drop zone */}
        <div
          role="button"
          tabIndex={disabled ? -1 : 0}
          aria-disabled={disabled}
          aria-describedby={hintId}
          aria-label="Pilih atau seret logo toko"
          onClick={openPicker}
          onKeyDown={handleKeyDown}
          onDragOver={handleDragOver}
          onDragEnter={handleDragOver}
          onDragLeave={(event) => {
            // Ignore leave events fired when moving over child elements.
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setIsDragging(false)
            }
          }}
          onDrop={handleDrop}
          className={cn(
            "flex min-h-32 min-w-0 flex-1 flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors outline-none",
            "focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-ring/15",
            isDragging ? "border-brand bg-brand-light" : "border-stone-300 bg-stone-50/60 hover:border-brand/60 hover:bg-brand-light/50",
            disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
          )}
        >
          <span className="flex size-10 items-center justify-center rounded-xl bg-card text-brand shadow-soft ring-1 ring-brand-soft">
            <UploadCloud className="size-5" aria-hidden="true" />
          </span>
          <p className="text-sm font-medium text-foreground">
            <span className="hidden @md/logo:inline">Seret & lepas logo di sini, atau </span>
            <span className="text-brand-dark underline-offset-4 @md/logo:underline">klik untuk memilih file</span>
          </p>
          <p id={hintId} className="text-xs text-muted-foreground">
            PNG, JPG, JPEG, atau WEBP · maksimal 2 MB
          </p>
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
            // Allow choosing the same file again after undoing.
            event.target.value = ""
          }}
        />
      </div>

      <LogoDraftStatus
        draft={draft}
        hasServerLogo={serverLogoUrl !== null}
        disabled={disabled}
        onReplace={openPicker}
        onRemove={onRemove}
        onUndo={onUndo}
      />
    </div>
  )
}

function LogoPreviewCaption({ draft, hasServerLogo }: { draft: ImageDraft; hasServerLogo: boolean }) {
  const caption =
    draft.kind === "replace"
      ? { label: "Belum disimpan", className: "bg-brand-light text-brand-dark ring-brand-soft" }
      : draft.kind === "remove"
        ? { label: "Akan dihapus", className: "bg-red-50 text-red-700 ring-red-200" }
        : { label: hasServerLogo ? "Logo saat ini" : "Belum ada logo", className: "bg-transparent text-muted-foreground ring-transparent" }

  return (
    <figcaption
      aria-live="polite"
      className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset", caption.className)}
    >
      {caption.label}
    </figcaption>
  )
}

/**
 * Shows an icon instead of the browser's broken-image box when a file cannot be decoded
 * (e.g. a corrupt file with an image extension; the server will reject it on save).
 */
function LogoPreviewImage({ src }: { src: string }) {
  const [hasFailed, setHasFailed] = useState(false)

  if (hasFailed) {
    return (
      <span className="flex flex-col items-center gap-1 px-2 text-center text-[11px] text-muted-foreground">
        <ImageOff className="size-7 text-stone-300" aria-hidden="true" />
        Pratinjau tidak tersedia
      </span>
    )
  }

  return <img src={src} alt="Pratinjau logo toko" className="size-full object-contain p-2" onError={() => setHasFailed(true)} />
}

interface LogoDraftStatusProps {
  draft: ImageDraft
  hasServerLogo: boolean
  disabled: boolean
  onReplace: () => void
  onRemove: () => void
  onUndo: () => void
}

function LogoDraftStatus({ draft, hasServerLogo, disabled, onReplace, onRemove, onUndo }: LogoDraftStatusProps) {
  const actionClassName = "h-9 gap-1.5 rounded-lg px-3"

  if (draft.kind === "replace") {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-brand-soft bg-brand-light/70 p-3 @md/logo:flex-row @md/logo:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <ImagePlus className="size-4 shrink-0 text-brand" aria-hidden="true" />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-foreground">{draft.file.name}</p>
            <p className="text-xs text-muted-foreground">
              {formatFileSize(draft.file.size)} · diunggah saat perubahan disimpan
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="sm" className={actionClassName} onClick={onReplace} disabled={disabled}>
            <RefreshCw className="size-3.5" aria-hidden="true" />
            Ganti
          </Button>
          <Button type="button" variant="ghost" size="sm" className={actionClassName} onClick={onUndo} disabled={disabled}>
            <Undo2 className="size-3.5" aria-hidden="true" />
            Batalkan
          </Button>
        </div>
      </div>
    )
  }

  if (draft.kind === "remove") {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-3 @md/logo:flex-row @md/logo:items-center">
        <p className="flex-1 text-sm text-red-700">Logo akan dihapus saat perubahan disimpan.</p>
        <Button type="button" variant="outline" size="sm" className={actionClassName} onClick={onUndo} disabled={disabled}>
          <Undo2 className="size-3.5" aria-hidden="true" />
          Batalkan
        </Button>
      </div>
    )
  }

  if (!hasServerLogo) {
    return null
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" size="sm" className={actionClassName} onClick={onReplace} disabled={disabled}>
        <RefreshCw className="size-3.5" aria-hidden="true" />
        Ganti logo
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn(actionClassName, "text-red-600 hover:bg-red-50 hover:text-red-700")}
        onClick={onRemove}
        disabled={disabled}
      >
        <Trash2 className="size-3.5" aria-hidden="true" />
        Hapus logo
      </Button>
    </div>
  )
}

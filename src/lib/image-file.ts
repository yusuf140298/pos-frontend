/**
 * Mirrors the backend image rules (UploadStoreLogoRequest, Store/UpdateEmployeeRequest photo):
 * jpg/jpeg/png/webp, at most 2 MB (2048 KB).
 */
export const IMAGE_MAX_SIZE_BYTES = 2 * 1024 * 1024

export const IMAGE_ACCEPTED_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const

const IMAGE_ACCEPTED_EXTENSIONS = ["png", "jpg", "jpeg", "webp"] as const

/** Value for the file input's `accept` attribute. */
export const IMAGE_ACCEPT_ATTRIBUTE = [...IMAGE_ACCEPTED_MIME_TYPES, ...IMAGE_ACCEPTED_EXTENSIONS.map((extension) => `.${extension}`)].join(",")

/**
 * Returns a user-facing error message, or null when the file is acceptable.
 * The server validates again; this only gives immediate feedback.
 */
export function validateImageFile(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  const hasAcceptedType = (IMAGE_ACCEPTED_MIME_TYPES as readonly string[]).includes(file.type)
  const hasAcceptedExtension = (IMAGE_ACCEPTED_EXTENSIONS as readonly string[]).includes(extension)

  if (!hasAcceptedType || !hasAcceptedExtension) {
    return "Format file tidak didukung. Gunakan PNG, JPG, JPEG, atau WEBP."
  }

  if (file.size > IMAGE_MAX_SIZE_BYTES) {
    return `Ukuran file ${formatFileSize(file.size)} melebihi batas 2 MB.`
  }

  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

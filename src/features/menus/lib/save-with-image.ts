import type { ImageDraft } from "@/hooks/use-image-draft"

export type SaveStep = "create" | "update" | "image-upload" | "image-delete" | "option-groups"

export type SaveResult<TRecord> =
  | { ok: true; record: TRecord }
  | { ok: false; failedStep: SaveStep; error: unknown; completedSteps: SaveStep[]; record: TRecord | null }

interface ImageRecordService<TRecord, TPayload> {
  create: (payload: TPayload, image: File | null) => Promise<TRecord>
  update: (id: number, payload: Partial<TPayload>) => Promise<TRecord>
  uploadImage: (id: number, image: File) => Promise<TRecord>
  removeImage: (id: number) => Promise<TRecord>
}

interface SaveWithImageInput<TRecord extends { id: number }, TPayload> {
  service: ImageRecordService<TRecord, TPayload>
  /** The record being edited, or null to create one. */
  record: TRecord | null
  payload: TPayload
  /** Whether the text fields changed (edit only; a create always sends them). */
  hasFieldChanges: boolean
  image: ImageDraft
  /** Runs last, e.g. assigning option groups to a menu. Returns the refreshed record. */
  afterSave?: (record: TRecord) => Promise<TRecord>
}

/**
 * Saves a record with the endpoints the API offers. A new record and its image go in one
 * multipart request. When editing, PUT refuses an image, so the fields are saved first and
 * the image is uploaded or removed afterwards. It stops at the first failure and reports what
 * was already saved; `record` is the latest server state seen.
 */
export async function saveWithImage<TRecord extends { id: number }, TPayload>({
  service,
  record,
  payload,
  hasFieldChanges,
  image,
  afterSave,
}: SaveWithImageInput<TRecord, TPayload>): Promise<SaveResult<TRecord>> {
  const steps: Array<{ step: SaveStep; run: (current: TRecord | null) => Promise<TRecord> }> = []

  if (!record) {
    steps.push({ step: "create", run: () => service.create(payload, image.kind === "replace" ? image.file : null) })
  } else {
    if (hasFieldChanges) {
      steps.push({ step: "update", run: () => service.update(record.id, payload) })
    }

    if (image.kind === "replace") {
      steps.push({ step: "image-upload", run: () => service.uploadImage(record.id, image.file) })
    } else if (image.kind === "remove") {
      steps.push({ step: "image-delete", run: () => service.removeImage(record.id) })
    }
  }

  if (afterSave) {
    steps.push({ step: "option-groups", run: (current) => afterSave(current as TRecord) })
  }

  const completedSteps: SaveStep[] = []
  let latest: TRecord | null = record

  for (const { step, run } of steps) {
    try {
      latest = await run(latest)
      completedSteps.push(step)
    } catch (error) {
      return { ok: false, failedStep: step, error, completedSteps, record: completedSteps.length > 0 ? latest : null }
    }
  }

  return { ok: true, record: latest as TRecord }
}

import type { ImageDraft } from "@/hooks/use-image-draft"
import { productService } from "@/services/product.service"
import type { Product, ProductPayload } from "@/types/product"

export type ProductSaveStep = "create" | "update" | "image-upload" | "image-delete"

export type ProductSaveResult =
  | { ok: true; product: Product }
  | { ok: false; failedStep: ProductSaveStep; error: unknown; completedSteps: ProductSaveStep[]; product: Product | null }

interface SaveProductInput {
  /** The product being edited, or null to create one. */
  product: Product | null
  payload: ProductPayload
  /** Whether the text fields changed (edit only; a create always sends them). */
  hasFieldChanges: boolean
  image: ImageDraft
}

/**
 * Saves a product with the endpoints the API offers. A new product and its image go in one
 * multipart request. When editing, PUT /products/{id} refuses an image, so the fields are
 * saved first and the image is uploaded or removed afterwards. It stops at the first
 * failure and reports what was already saved; `product` is the latest server state seen.
 */
export async function saveProduct({ product, payload, hasFieldChanges, image }: SaveProductInput): Promise<ProductSaveResult> {
  if (!product) {
    try {
      return { ok: true, product: await productService.create(payload, image.kind === "replace" ? image.file : null) }
    } catch (error) {
      return { ok: false, failedStep: "create", error, completedSteps: [], product: null }
    }
  }

  const steps: Array<{ step: ProductSaveStep; run: () => Promise<Product> }> = []

  if (hasFieldChanges) {
    steps.push({ step: "update", run: () => productService.update(product.id, payload) })
  }

  if (image.kind === "replace") {
    steps.push({ step: "image-upload", run: () => productService.uploadImage(product.id, image.file) })
  } else if (image.kind === "remove") {
    steps.push({ step: "image-delete", run: () => productService.removeImage(product.id) })
  }

  const completedSteps: ProductSaveStep[] = []
  let latest: Product = product

  for (const { step, run } of steps) {
    try {
      latest = await run()
      completedSteps.push(step)
    } catch (error) {
      return { ok: false, failedStep: step, error, completedSteps, product: completedSteps.length > 0 ? latest : null }
    }
  }

  return { ok: true, product: latest }
}

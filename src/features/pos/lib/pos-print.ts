const PAPER_KEY = "pos.paper"

export type PaperWidth = "58" | "80"

export function readPaperWidth(): PaperWidth {
  try {
    return window.localStorage.getItem(PAPER_KEY) === "58" ? "58" : "80"
  } catch {
    return "80"
  }
}

export function savePaperWidth(paper: PaperWidth): void {
  try {
    window.localStorage.setItem(PAPER_KEY, paper)
  } catch {
    // Storage unavailable: the choice only lasts for this page.
  }
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/**
 * Prints the server's monospaced lines (receipt or kitchen ticket) through a hidden iframe,
 * so the POS screen itself is never printed. The page width follows the paper (58 / 80 mm).
 */
export function printLines(lines: string[], paper: string, title: string): void {
  const iframe = document.createElement("iframe")
  iframe.setAttribute("aria-hidden", "true")
  iframe.style.position = "fixed"
  iframe.style.width = "0"
  iframe.style.height = "0"
  iframe.style.border = "0"
  iframe.style.right = "0"
  iframe.style.bottom = "0"
  document.body.append(iframe)

  const doc = iframe.contentDocument

  if (!doc || !iframe.contentWindow) {
    iframe.remove()

    return
  }

  doc.open()
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    @page { size: ${paper}mm auto; margin: 2mm; }
    body { margin: 0; }
    pre { font-family: "Courier New", ui-monospace, monospace; font-size: ${paper === "58" ? "10px" : "12px"}; line-height: 1.25; margin: 0; white-space: pre; }
  </style></head><body><pre>${escapeHtml(lines.join("\n"))}</pre></body></html>`)
  doc.close()

  const cleanup = () => window.setTimeout(() => iframe.remove(), 1_000)
  iframe.contentWindow.addEventListener("afterprint", cleanup, { once: true })
  window.setTimeout(() => {
    iframe.contentWindow?.focus()
    iframe.contentWindow?.print()
    // Some browsers never fire afterprint for iframes.
    window.setTimeout(cleanup, 60_000)
  }, 50)
}
